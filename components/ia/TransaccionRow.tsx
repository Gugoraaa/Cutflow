"use client";
import { LuCheck, LuX, LuInfo } from 'react-icons/lu';
import { getCicloForDate, formatCicloLabel } from '@/lib/ciclos';
import { confianzaBadge, confianzaLabel } from '@/lib/constants';
import type { TransaccionEditable, CategoriaRow } from '@/types';

interface TransaccionRowProps {
  tx: TransaccionEditable;
  categorias: CategoriaRow[];
  onUpdate: (changes: Partial<TransaccionEditable>) => void;
}

export default function TransaccionRow({ tx, categorias, onUpdate }: TransaccionRowProps) {
  const ciclo = tx.fecha_editada ? getCicloForDate(tx.fecha_editada) : null;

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
