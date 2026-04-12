import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

// Normaliza un nombre de comercio para usar como patrón de aprendizaje
function normalizarPatron(nombre: string): string {
  return nombre.toLowerCase().trim().replace(/\s+/g, ' ');
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!apiKey || apiKey === 'PEGA_TU_API_KEY_AQUI') {
      return NextResponse.json(
        { error: 'API key de Gemini no configurada. Agrega GOOGLE_GENERATIVE_AI_API_KEY en .env.local' },
        { status: 503 }
      );
    }

    const body = await req.json();
    const { imageBase64, mimeType } = body as { imageBase64: string; mimeType: string };

    if (!imageBase64) {
      return NextResponse.json({ error: 'No se recibió imagen' }, { status: 400 });
    }

    // ─── Cargar categorías y patrones aprendidos desde Supabase ───────────
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    );

    const [{ data: categoriasData }, { data: patronesData }] = await Promise.all([
      supabase.from('categorias').select('id,nombre').order('nombre'),
      supabase
        .from('categoria_aprendizaje')
        .select('patron,categoria_id,confirmaciones,categorias(nombre)')
        .order('confirmaciones', { ascending: false })
        .limit(100),
    ]);

    const categorias = (categoriasData ?? []) as { id: number; nombre: string }[];
    const patronesAprendidos = (patronesData ?? []) as unknown as {
      patron: string;
      categoria_id: number;
      confirmaciones: number;
      categorias: { nombre: string } | null;
    }[];

    const listaCategorias = categorias.map((c) => c.nombre).join(', ');
    const listaPatrones = patronesAprendidos
      .filter((p) => p.categorias?.nombre)
      .map((p) => `"${p.patron}" → "${p.categorias!.nombre}" (confirmado ${p.confirmaciones}x)`)
      .join('\n');

    // ─── Prompt para Gemini ──────────────────────────────────────────���─────
    const prompt = `Eres un asistente experto en finanzas personales mexicanas. Analiza esta imagen y extrae TODAS las transacciones de GASTOS que encuentres.

La imagen puede ser: un ticket de compra, estado de cuenta bancario, captura de app bancaria, factura o comprobante.

CATEGORÍAS DISPONIBLES (usa exactamente estos nombres):
${listaCategorias}

${listaPatrones ? `PATRONES APRENDIDOS DEL USUARIO (usa estos para asignar categorías con mayor confianza):
${listaPatrones}

` : ''}INSTRUCCIONES:
1. Extrae TODAS las transacciones de gastos que veas en la imagen
2. Si hay múltiples cargos en un estado de cuenta, extrae cada uno por separado
3. NO incluyas pagos, abonos, depósitos ni transferencias recibidas (solo GASTOS)
4. Si hay totales o subtotales, NO los incluyas como transacción separada (ya están en los ítems individuales o representa el total del ticket)
5. Para tickets de una sola compra, crea UNA transacción con el total
6. Para estados de cuenta con múltiples cargos, crea UNA transacción por cargo
7. Normaliza los montos a números decimales (ej: 1,234.56 → 1234.56)
8. Si la fecha no tiene año, usa 2026
9. Para la categoría, elige la más apropiada de las disponibles; si el patrón aparece en los aprendidos, úsalo
10. Si no estás seguro de la categoría, ponla como "baja" en confianza_categoria

Responde ÚNICAMENTE con JSON válido, sin texto adicional antes ni después:

{
  "transacciones": [
    {
      "nombre": "nombre del comercio o descripción concisa",
      "cantidad": 0.00,
      "fecha": "YYYY-MM-DD",
      "categoria_sugerida": "nombre exacto de categoría",
      "confianza_categoria": "alta|media|baja",
      "notas": "observación opcional si algo es ambiguo"
    }
  ]
}`;

    // ─── Llamada a Gemini ──────────────────────────────────────────────────
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const result = await model.generateContent([
      {
        inlineData: {
          data: imageBase64,
          mimeType: mimeType || 'image/jpeg',
        },
      },
      { text: prompt },
    ]);

    const responseText = result.response.text().trim();

    // Limpiar posibles bloques de código markdown
    const jsonText = responseText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let parsed: { transacciones: TransaccionIA[] };
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      return NextResponse.json(
        { error: 'La IA no devolvió un formato JSON válido', raw: responseText },
        { status: 422 }
      );
    }

    // Enriquecer con categoria_id resuelto
    const categoriaByNombre = new Map(categorias.map((c) => [c.nombre.toLowerCase(), c.id]));
    const transacciones = (parsed.transacciones ?? []).map((t) => ({
      ...t,
      categoria_id: categoriaByNombre.get((t.categoria_sugerida ?? '').toLowerCase()) ?? null,
      patron_normalizado: normalizarPatron(t.nombre),
    }));

    return NextResponse.json({ transacciones });
  } catch (err) {
    console.error('[analizar-imagen]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

interface TransaccionIA {
  nombre: string;
  cantidad: number;
  fecha: string;
  categoria_sugerida: string;
  confianza_categoria: 'alta' | 'media' | 'baja';
  notas?: string;
  categoria_id?: number | null;
  patron_normalizado?: string;
}
