"use client";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LuUpload, LuScanLine, LuCheck, LuX, LuRefreshCw, LuSave,
  LuTriangleAlert, LuInfo, LuCircleCheckBig, LuZap
} from 'react-icons/lu';
import { createClient } from '@/lib/supabase/client';
import { getCicloForDate, formatCicloLabel, todayDateStr } from '@/lib/ciclos';

// ─── Tipos ────────────────────────────────────────────────────────────────────
interface TransaccionIA {
  nombre: string;
  cantidad: number;
  fecha: string;
  categoria_sugerida: string;
  confianza_categoria: 'alta' | 'media' | 'baja';
  notas?: string;
  categoria_id: number | null;
  patron_normalizado: string;
}

interface TransaccionEditable extends TransaccionIA {
  uid: string;           // id local para React key
  incluir: boolean;      // si el usuario quiere guardar esta fila
  categoria_id_editada: number | null;  // puede diferir de la sugerida
  nombre_editado: string;
  cantidad_editada: string;
  fecha_editada: string;
}

interface CategoriaRow { id: number; nombre: string }

type Paso = 'upload' | 'analizando' | 'revision' | 'guardando' | 'exito';

const confianzaBadge: Record<string, string> = {
  alta:  'bg-green-500/20 text-green-400 border-green-500/30',
  media: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  baja:  'bg-red-500/20 text-red-400 border-red-500/30',
};

const confianzaLabel: Record<string, string> = {
  alta: 'Alta', media: 'Media', baja: 'Baja',
};

// ─── Componente principal ──────────────────────────────────────────────────────
export default function IAPage() {
  const [paso, setPaso] = useState<Paso>('upload');
  const [imagenPreview, setImagenPreview] = useState<string | null>(null);
  const [imagenBase64, setImagenBase64] = useState<string | null>(null);
  const [imagenMime, setImagenMime] = useState<string>('image/jpeg');
  const [transacciones, setTransacciones] = useState<TransaccionEditable[]>([]);
  const [categorias, setCategorias] = useState<CategoriaRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [progreso, setProgreso] = useState<string>('');
  const [guardados, setGuardados] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Cargar categorías al montar
  useEffect(() => {
    createClient()
      .from('categorias')
      .select('id,nombre')
      .order('nombre')
      .then(({ data }) => setCategorias((data ?? []) as CategoriaRow[]));
  }, []);

  // ─── Manejo de imagen ──────────────────────────────────────────────────────
  const procesarArchivo = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Solo se aceptan imágenes (JPG, PNG, WEBP, HEIC).');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('La imagen es demasiado grande (máx. 20MB).');
      return;
    }

    setError(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setImagenPreview(dataUrl);
      // Extraer base64 puro (sin el prefijo data:...,)
      const base64 = dataUrl.split(',')[1];
      setImagenBase64(base64);
      setImagenMime(file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
  }, []);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) procesarArchivo(file);
    e.target.value = ''; // reset para permitir seleccionar el mismo archivo
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) procesarArchivo(file);
    },
    [procesarArchivo]
  );

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);

  // ─── Análisis con Gemini ───────────────────────────────────────────────────
  const analizarImagen = async () => {
    if (!imagenBase64) return;

    setPaso('analizando');
    setError(null);
    setProgreso('Enviando imagen a Gemini AI...');

    try {
      const res = await fetch('/api/analizar-imagen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: imagenBase64, mimeType: imagenMime }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? `Error ${res.status}`);
      }

      const txIA = (data.transacciones ?? []) as TransaccionIA[];

      if (txIA.length === 0) {
        setError('La IA no encontró transacciones de gastos en esta imagen. Intenta con otra imagen más clara.');
        setPaso('upload');
        return;
      }

      // Convertir a editable
      const editables: TransaccionEditable[] = txIA.map((t, i) => ({
        ...t,
        uid: `tx-${i}-${Date.now()}`,
        incluir: true,
        categoria_id_editada: t.categoria_id,
        nombre_editado: t.nombre,
        cantidad_editada: String(t.cantidad),
        fecha_editada: t.fecha || todayDateStr(),
      }));

      setTransacciones(editables);
      setPaso('revision');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al analizar la imagen');
      setPaso('upload');
    }
  };

  // ─── Actualizar campo de una transacción ──────────────────────────────────
  const updateTx = (uid: string, changes: Partial<TransaccionEditable>) => {
    setTransacciones((prev) =>
      prev.map((tx) => (tx.uid === uid ? { ...tx, ...changes } : tx))
    );
  };

  // ─── Guardar transacciones confirmadas ────────────────────────────────────
  const guardarTransacciones = async () => {
    const aGuardar = transacciones.filter((tx) => tx.incluir);
    if (aGuardar.length === 0) {
      setError('Selecciona al menos una transacción para guardar.');
      return;
    }

    setPaso('guardando');
    setError(null);
    const supabase = createClient();
    let count = 0;

    for (const tx of aGuardar) {
      const cantidadNum = parseFloat(tx.cantidad_editada);
      if (!cantidadNum || cantidadNum <= 0) continue;

      // Insertar gasto
      const { error: insertError } = await supabase.from('gastos').insert({
        nombre: tx.nombre_editado.trim() || tx.nombre,
        cantidad: cantidadNum,
        fecha: tx.fecha_editada,
        categoria: tx.categoria_id_editada,
        detalles: tx.notas ? `[IA] ${tx.notas}` : '[IA] Importado automáticamente',
      });

      if (insertError) {
        console.error('Error guardando gasto:', insertError.message);
        continue;
      }

      count++;

      // Aprender la categoría si el usuario la confirmó o cambió
      if (tx.categoria_id_editada) {
        await fetch('/api/aprender-categoria', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patron: tx.patron_normalizado || tx.nombre.toLowerCase().trim(),
            categoria_id: tx.categoria_id_editada,
          }),
        });
      }
    }

    setGuardados(count);
    setPaso('exito');
  };

  // ─── Reiniciar ────────────────────────────────────────────────────────────
  const reiniciar = () => {
    setPaso('upload');
    setImagenPreview(null);
    setImagenBase64(null);
    setTransacciones([]);
    setError(null);
    setProgreso('');
    setGuardados(0);
  };

  const txSeleccionadas = transacciones.filter((t) => t.incluir).length;
  const totalSeleccionado = transacciones
    .filter((t) => t.incluir)
    .reduce((s, t) => s + (parseFloat(t.cantidad_editada) || 0), 0);

  // ──────────────────────────────────────────────────────────────────────��───
  return (
    <div className="min-h-screen text-white p-4 sm:p-6 md:p-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500/30 to-blue-500/30 border border-violet-500/20 flex items-center justify-center">
            <LuZap size={20} className="text-violet-400" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Analizar con IA</h1>
          </div>
        </div>
        <p className="text-gray-500 text-sm ml-[52px]">
          Sube una foto de tu ticket, estado de cuenta o captura bancaria y la IA extraerá los gastos automáticamente
        </p>
      </div>

      {/* Indicador de pasos */}
      <StepIndicator paso={paso} />

      <div className="mt-8">
        {/* ── PASO 1: Upload ── */}
        {paso === 'upload' && (
          <div className="max-w-2xl mx-auto">
            {/* Zona de drop */}
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => inputRef.current?.click()}
              className={`relative border-2 border-dashed rounded-3xl p-12 text-center cursor-pointer transition-all duration-200 ${
                isDragging
                  ? 'border-violet-500 bg-violet-500/10'
                  : imagenPreview
                    ? 'border-blue-500/50 bg-blue-500/5'
                    : 'border-gray-700 hover:border-gray-500 hover:bg-white/[0.02]'
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                onChange={handleFileInput}
                className="hidden"
              />

              {imagenPreview ? (
                <div className="flex flex-col items-center gap-4">
                  {/* Thumbnail */}
                  <div className="relative w-full max-h-64 rounded-2xl overflow-hidden bg-gray-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imagenPreview}
                      alt="Imagen seleccionada"
                      className="w-full max-h-64 object-contain"
                    />
                  </div>
                  <p className="text-sm text-gray-400">Imagen cargada. Haz click para cambiarla.</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-gray-800 flex items-center justify-center">
                    <LuUpload size={28} className="text-gray-500" />
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-gray-200 mb-1">
                      Arrastra tu imagen aquí
                    </p>
                    <p className="text-sm text-gray-500">
                      o haz click para seleccionar • JPG, PNG, WEBP, HEIC • máx 20MB
                    </p>
                  </div>
                  <p className="text-xs text-gray-600 mt-2">
                    Funciona con tickets, estados de cuenta, capturas de apps bancarias y facturas
                  </p>
                </div>
              )}
            </div>

            {/* Tips */}
            <div className="mt-4 bg-[#16161F] border border-gray-800 rounded-2xl p-4">
              <div className="flex gap-2 items-start">
                <LuInfo size={16} className="text-blue-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-gray-300 mb-1">Tips para mejores resultados</p>
                  <ul className="text-xs text-gray-500 space-y-1">
                    <li>• Asegúrate de que el texto sea legible y no esté cortado</li>
                    <li>• Para estados de cuenta: captura el período completo con todos los movimientos</li>
                    <li>• Los tickets con buena iluminación se leen mejor</li>
                    <li>• La IA aprende de tus correcciones de categorías con el tiempo</li>
                  </ul>
                </div>
              </div>
            </div>

            {error && (
              <div className="mt-4 bg-red-500/10 border border-red-500/30 rounded-2xl p-4 flex gap-3">
                <LuTriangleAlert size={18} className="text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-300">{error}</p>
              </div>
            )}

            {imagenPreview && (
              <button
                onClick={analizarImagen}
                className="mt-6 w-full bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-3 transition-all shadow-lg shadow-violet-500/20 active:scale-[0.99]"
              >
                <LuScanLine size={22} />
                Analizar con Gemini AI
              </button>
            )}
          </div>
        )}

        {/* ── PASO 2: Analizando ── */}
        {paso === 'analizando' && (
          <div className="max-w-lg mx-auto text-center py-16">
            <div className="relative w-20 h-20 mx-auto mb-6">
              <div className="absolute inset-0 rounded-full border-4 border-violet-500/20 animate-ping" />
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-violet-500/20 to-blue-500/20 border border-violet-500/30 flex items-center justify-center">
                <LuScanLine size={32} className="text-violet-400 animate-pulse" />
              </div>
            </div>
            <h2 className="text-xl font-bold mb-2">Analizando imagen...</h2>
            <p className="text-gray-500 text-sm mb-1">{progreso || 'Gemini AI está procesando tu imagen'}</p>
            <p className="text-gray-600 text-xs">Esto puede tomar unos segundos</p>
          </div>
        )}

        {/* ── PASO 3: Revisión ── */}
        {paso === 'revision' && (
          <div className="max-w-5xl mx-auto">
            {/* Header de revisión */}
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
              <div>
                <h2 className="text-xl font-bold">Revisa las transacciones detectadas</h2>
                <p className="text-gray-500 text-sm mt-0.5">
                  Verifica, edita o descarta cada transacción antes de guardar
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={reiniciar}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/5 transition-colors text-sm font-medium border border-gray-800"
                >
                  <LuRefreshCw size={16} />
                  Nueva imagen
                </button>
              </div>
            </div>

            {/* Imagen original (colapsable) */}
            {imagenPreview && (
              <details className="mb-4 bg-[#16161F] border border-gray-800 rounded-2xl overflow-hidden">
                <summary className="px-5 py-3 text-sm text-gray-400 cursor-pointer hover:text-white select-none">
                  Ver imagen original
                </summary>
                <div className="px-5 pb-4 max-h-64 overflow-y-auto">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imagenPreview} alt="Original" className="max-h-60 mx-auto rounded-xl object-contain" />
                </div>
              </details>
            )}

            {/* Acciones rápidas */}
            <div className="flex items-center gap-3 mb-4">
              <button
                onClick={() => setTransacciones((p) => p.map((t) => ({ ...t, incluir: true })))}
                className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
              >
                Seleccionar todas
              </button>
              <span className="text-gray-700">·</span>
              <button
                onClick={() => setTransacciones((p) => p.map((t) => ({ ...t, incluir: false })))}
                className="text-xs text-gray-500 hover:text-gray-300 transition-colors"
              >
                Deseleccionar todas
              </button>
              <span className="text-gray-700 ml-auto">·</span>
              <span className="text-xs text-gray-500">
                {txSeleccionadas} de {transacciones.length} seleccionadas
              </span>
            </div>

            {/* Tabla de transacciones */}
            <div className="space-y-2 mb-6">
              {transacciones.map((tx) => (
                <TransaccionRow
                  key={tx.uid}
                  tx={tx}
                  categorias={categorias}
                  onUpdate={(changes) => updateTx(tx.uid, changes)}
                />
              ))}
            </div>

            {error && (
              <div className="mb-4 bg-red-500/10 border border-red-500/30 rounded-xl p-3 flex gap-2 text-sm text-red-300">
                <LuTriangleAlert size={16} className="flex-shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            {/* Footer con total y botón guardar */}
            <div className="sticky bottom-0 bg-[#0a0a0a]/90 backdrop-blur-sm border-t border-gray-800 -mx-4 px-4 py-4 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8">
              <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-sm text-gray-400">
                    <span className="font-bold text-white">{txSeleccionadas}</span> transacción{txSeleccionadas !== 1 ? 'es' : ''} •{' '}
                    <span className="font-bold text-[#BA2228]">
                      ${totalSeleccionado.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </p>
                  <p className="text-xs text-gray-600 mt-0.5">
                    La IA aprenderá de tus correcciones de categorías
                  </p>
                </div>
                <button
                  onClick={guardarTransacciones}
                  disabled={txSeleccionadas === 0}
                  className="bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white px-8 py-3 rounded-2xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-violet-500/20 active:scale-[0.99]"
                >
                  <LuSave size={18} />
                  Guardar {txSeleccionadas > 0 ? txSeleccionadas : ''} gasto{txSeleccionadas !== 1 ? 's' : ''}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── PASO 4: Guardando ── */}
        {paso === 'guardando' && (
          <div className="max-w-lg mx-auto text-center py-16">
            <div className="w-20 h-20 rounded-full bg-blue-500/20 border border-blue-500/30 flex items-center justify-center mx-auto mb-6 animate-pulse">
              <LuSave size={32} className="text-blue-400" />
            </div>
            <h2 className="text-xl font-bold mb-2">Guardando gastos...</h2>
            <p className="text-gray-500 text-sm">Registrando en tu historial y aprendiendo categorías</p>
          </div>
        )}

        {/* ── PASO 5: Éxito ── */}
        {paso === 'exito' && (
          <div className="max-w-lg mx-auto text-center py-16">
            <div className="w-20 h-20 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center mx-auto mb-6">
              <LuCircleCheckBig size={36} className="text-green-400" />
            </div>
            <h2 className="text-2xl font-bold mb-2 text-green-400">
              {guardados === 0 ? 'Sin cambios' : `${guardados} gasto${guardados !== 1 ? 's' : ''} guardado${guardados !== 1 ? 's' : ''}`}
            </h2>
            <p className="text-gray-400 text-sm mb-8">
              {guardados > 0
                ? 'Los gastos ya aparecen en tu historial y la IA ha aprendido de tus categorías.'
                : 'No se guardó ninguna transacción.'
              }
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={reiniciar}
                className="flex items-center justify-center gap-2 px-6 py-3 rounded-2xl border border-gray-700 text-gray-300 hover:bg-white/5 transition-colors font-medium"
              >
                <LuScanLine size={18} />
                Analizar otra imagen
              </button>
              <a
                href="/gastos"
                className="flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-[#16161F] border border-gray-800 text-gray-300 hover:bg-white/5 transition-colors font-medium"
              >
                Ver mis gastos
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Componente: Indicador de pasos ───────────────────────────────────────────
function StepIndicator({ paso }: { paso: Paso }) {
  const pasos = [
    { id: 'upload',     label: 'Subir imagen' },
    { id: 'analizando', label: 'Analizando' },
    { id: 'revision',   label: 'Revisar' },
    { id: 'guardando',  label: 'Guardando' },
    { id: 'exito',      label: 'Listo' },
  ];
  const idx = pasos.findIndex((p) => p.id === paso);
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      {pasos.map((p, i) => (
        <React.Fragment key={p.id}>
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
            i < idx  ? 'bg-green-500/20 text-green-400' :
            i === idx ? 'bg-violet-500/20 text-violet-300 border border-violet-500/30' :
            'bg-gray-900 text-gray-600'
          }`}>
            {i < idx && <LuCheck size={12} />}
            <span className="hidden sm:inline">{p.label}</span>
            <span className="sm:hidden">{i + 1}</span>
          </div>
          {i < pasos.length - 1 && (
            <div className={`flex-1 h-px max-w-[32px] ${i < idx ? 'bg-green-500/40' : 'bg-gray-800'}`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

// ─── Componente: Fila de transacción editable ─────────────────────────────────
interface TransaccionRowProps {
  tx: TransaccionEditable;
  categorias: CategoriaRow[];
  onUpdate: (changes: Partial<TransaccionEditable>) => void;
}

function TransaccionRow({ tx, categorias, onUpdate }: TransaccionRowProps) {
  const ciclo = tx.fecha_editada ? getCicloForDate(tx.fecha_editada) : null;
  const categoriaActual = categorias.find((c) => c.id === tx.categoria_id_editada);

  return (
    <div className={`bg-[#16161F] border rounded-2xl p-4 transition-all ${
      tx.incluir ? 'border-gray-800' : 'border-gray-900 opacity-50'
    }`}>
      <div className="flex items-start gap-3">
        {/* Checkbox */}
        <button
          onClick={() => onUpdate({ incluir: !tx.incluir })}
          className={`mt-0.5 w-5 h-5 rounded-md flex-shrink-0 flex items-center justify-center border-2 transition-all ${
            tx.incluir
              ? 'bg-violet-600 border-violet-600'
              : 'bg-transparent border-gray-700 hover:border-gray-500'
          }`}
        >
          {tx.incluir && <LuCheck size={11} className="text-white" />}
        </button>

        {/* Contenido */}
        <div className="flex-1 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {/* Nombre */}
            <div className="xl:col-span-1">
              <label className="block text-[10px] text-gray-600 uppercase tracking-widest mb-1 font-bold">Nombre</label>
              <input
                type="text"
                value={tx.nombre_editado}
                onChange={(e) => onUpdate({ nombre_editado: e.target.value })}
                disabled={!tx.incluir}
                className="w-full bg-[#0d0d12] border border-gray-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500 transition-colors disabled:opacity-50"
              />
            </div>

            {/* Monto */}
            <div>
              <label className="block text-[10px] text-gray-600 uppercase tracking-widest mb-1 font-bold">Monto</label>
              <input
                type="number"
                value={tx.cantidad_editada}
                onChange={(e) => onUpdate({ cantidad_editada: e.target.value })}
                disabled={!tx.incluir}
                className="w-full bg-[#0d0d12] border border-gray-800 rounded-xl px-3 py-2 text-sm text-[#BA2228] font-bold focus:outline-none focus:border-violet-500 transition-colors disabled:opacity-50"
              />
            </div>

            {/* Fecha */}
            <div>
              <label className="block text-[10px] text-gray-600 uppercase tracking-widest mb-1 font-bold">Fecha</label>
              <input
                type="date"
                value={tx.fecha_editada}
                onChange={(e) => onUpdate({ fecha_editada: e.target.value })}
                disabled={!tx.incluir}
                className="w-full bg-[#0d0d12] border border-gray-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500 transition-colors disabled:opacity-50 [color-scheme:dark]"
              />
              {ciclo && tx.incluir && (
                <p className="text-[10px] text-blue-400/70 mt-1 truncate">{formatCicloLabel(ciclo)}</p>
              )}
            </div>

            {/* Categoría */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] text-gray-600 uppercase tracking-widest font-bold">Categoría</label>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${confianzaBadge[tx.confianza_categoria] ?? ''}`}>
                  {confianzaLabel[tx.confianza_categoria]}
                </span>
              </div>
              <select
                value={tx.categoria_id_editada ?? ''}
                onChange={(e) => onUpdate({ categoria_id_editada: e.target.value ? Number(e.target.value) : null })}
                disabled={!tx.incluir}
                className="w-full bg-[#0d0d12] border border-gray-800 rounded-xl px-3 py-2 text-sm text-gray-300 focus:outline-none focus:border-violet-500 transition-colors disabled:opacity-50 appearance-none"
              >
                <option value="">Sin categoría</option>
                {categorias.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.nombre}</option>
                ))}
              </select>
              {/* Indicador si la categoría fue cambiada */}
              {tx.categoria_id_editada !== tx.categoria_id && tx.categoria_id !== null && tx.incluir && (
                <p className="text-[10px] text-yellow-400/70 mt-1">
                  IA sugirió: {tx.categoria_sugerida} — la IA aprenderá tu corrección
                </p>
              )}
            </div>
          </div>

          {/* Notas de la IA */}
          {tx.notas && (
            <div className="mt-2 flex items-center gap-1.5">
              <LuInfo size={12} className="text-blue-400/60 flex-shrink-0" />
              <p className="text-[11px] text-gray-600 italic">{tx.notas}</p>
            </div>
          )}
        </div>

        {/* Botón descartar */}
        {tx.incluir && (
          <button
            onClick={() => onUpdate({ incluir: false })}
            className="text-gray-700 hover:text-red-400 transition-colors p-1 flex-shrink-0"
            title="Descartar esta transacción"
          >
            <LuX size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
