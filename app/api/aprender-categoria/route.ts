import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * Guarda o actualiza el mapeo merchant → categoría aprendido del usuario.
 * Si el patrón ya existe y la categoría es la misma, incrementa confirmaciones.
 * Si la categoría cambió, la actualiza y resetea a 1 confirmación.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { patron, categoria_id } = body as { patron: string; categoria_id: number };

    if (!patron || !categoria_id) {
      return NextResponse.json({ error: 'patron y categoria_id son requeridos' }, { status: 400 });
    }

    const patronNormalizado = patron.toLowerCase().trim().replace(/\s+/g, ' ');

    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    );

    // Verificar si ya existe el patrón
    const { data: existing } = await supabase
      .from('categoria_aprendizaje')
      .select('id,categoria_id,confirmaciones')
      .eq('patron', patronNormalizado)
      .maybeSingle();

    if (existing) {
      if (existing.categoria_id === categoria_id) {
        // Misma categoría: incrementar confirmaciones
        await supabase
          .from('categoria_aprendizaje')
          .update({ confirmaciones: existing.confirmaciones + 1, updated_at: new Date().toISOString() })
          .eq('id', existing.id);
      } else {
        // Categoría diferente: actualizar y resetear confianza
        await supabase
          .from('categoria_aprendizaje')
          .update({ categoria_id, confirmaciones: 1, updated_at: new Date().toISOString() })
          .eq('id', existing.id);
      }
    } else {
      // Nuevo patrón
      await supabase.from('categoria_aprendizaje').insert({
        patron: patronNormalizado,
        categoria_id,
        confirmaciones: 1,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[aprender-categoria]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error interno' },
      { status: 500 }
    );
  }
}
