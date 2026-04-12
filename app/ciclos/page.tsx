"use client";
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LuChevronDown, LuChevronRight } from "react-icons/lu";
import { createClient } from "@/lib/supabase/client";
import { calculateMetrics } from '@/lib/metricas';
import type { GastoRow, IngresoRow } from '@/lib/metricas';
import { formatFechaLimitePago } from '@/lib/ciclos';

type CicloResumen = {
  ciclo_inicio: string;
  ciclo_fin: string;
  fecha_limite_pago: string;
  num_gastos: number;
  total_gastado: number;
  estado: 'abierto' | 'cerrado' | 'vencido';
};

type GastoDelCiclo = {
  id: number;
  nombre: string | null;
  cantidad: number | null;
  fecha: string | null;
  categoria_nombre: string | null;
  detalles: string | null;
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function formatDateShort(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MESES[m - 1]} ${y}`;
}

function formatCiclo(inicio: string, fin: string): string {
  const [, im] = inicio.split('-').map(Number);
  const [fy, fm, fd] = fin.split('-').map(Number);
  return `12 ${MESES[im - 1]} – ${fd} ${MESES[fm - 1]} ${fy}`;
}

const estadoBadge: Record<string, string> = {
  abierto: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
  cerrado: 'bg-gray-500/20 text-gray-400 border border-gray-500/30',
  vencido: 'bg-red-500/20 text-red-400 border border-red-500/30',
};
const estadoLabel: Record<string, string> = {
  abierto: 'Abierto',
  cerrado: 'Cerrado',
  vencido: 'Vencido',
};

const fmt = (n: number) => `$${(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

export default function CiclosPage() {
  const [ciclos, setCiclos] = useState<CicloResumen[]>([]);
  const [gastos, setGastos] = useState<GastoRow[]>([]);
  const [ingresos, setIngresos] = useState<IngresoRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Expanded state: ciclo_inicio → gastos array or null (loading)
  const [expandedCiclo, setExpandedCiclo] = useState<string | null>(null);
  const [cicloGastos, setCicloGastos] = useState<Record<string, GastoDelCiclo[]>>({});
  const [loadingCiclo, setLoadingCiclo] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const supabase = createClient();

    try {
      const [ciclosResult, gastosResult, ingresosResult] = await Promise.all([
        supabase
          .from('v_ciclos_resumen')
          .select('ciclo_inicio,ciclo_fin,fecha_limite_pago,num_gastos,total_gastado,estado')
          .order('ciclo_inicio', { ascending: false }),
        supabase.from("gastos").select("id,nombre,cantidad,fecha,categoria,detalles").order("fecha", { ascending: false }),
        supabase.from("ingresos").select("id,fecha,nombre,monto,estado").order("fecha", { ascending: false }),
      ]);

      if (ciclosResult.error) throw ciclosResult.error;
      if (gastosResult.error) throw gastosResult.error;
      if (ingresosResult.error) throw ingresosResult.error;

      setCiclos((ciclosResult.data ?? []) as unknown as CicloResumen[]);
      setGastos((gastosResult.data ?? []) as unknown as GastoRow[]);
      setIngresos((ingresosResult.data ?? []) as unknown as IngresoRow[]);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Error al cargar datos");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const metricas = useMemo(() => calculateMetrics(gastos, ingresos), [gastos, ingresos]);

  const toggleCiclo = async (inicio: string) => {
    if (expandedCiclo === inicio) {
      setExpandedCiclo(null);
      return;
    }

    setExpandedCiclo(inicio);

    // Si ya tenemos los gastos de este ciclo, no volver a cargar
    if (cicloGastos[inicio]) return;

    setLoadingCiclo(inicio);
    const supabase = createClient();

    const { data, error } = await supabase
      .from('v_gastos_con_ciclo')
      .select('id,nombre,cantidad,fecha,categoria_nombre,detalles')
      .eq('ciclo_inicio', inicio)
      .order('fecha', { ascending: false });

    if (!error && data) {
      setCicloGastos((prev) => ({ ...prev, [inicio]: data as unknown as GastoDelCiclo[] }));
    }
    setLoadingCiclo(null);
  };

  return (
    <div className="min-h-screen text-white p-4 sm:p-6 md:p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Ciclos de Tarjeta</h1>
        <p className="text-gray-500 text-sm">Historial de ciclos de corte y su estado de pago</p>
      </div>

      {/* Resumen financiero global */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        <SummaryCard label="Deuda Total" value={fmt(metricas.deudaTotalTarjeta)}
          color={metricas.deudaTotalTarjeta > 0 ? 'text-red-400' : 'text-green-400'} />
        <SummaryCard label="Deuda Exigible" value={fmt(metricas.deudaExigible)}
          color={metricas.deudaExigible > 0 ? 'text-orange-400' : 'text-gray-400'} />
        <SummaryCard label="No Exigible (ciclo actual)" value={fmt(metricas.deudaNoExigible)}
          color="text-blue-400" />
        <SummaryCard label="Saldo a Favor" value={fmt(metricas.saldoAFavor)}
          color={metricas.saldoAFavor > 0 ? 'text-green-400' : 'text-gray-500'} />
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-gray-500 text-sm">Cargando ciclos...</div>
      ) : loadError ? (
        <div className="flex items-center justify-center py-16 text-red-400 text-sm">Error: {loadError}</div>
      ) : ciclos.length === 0 ? (
        <div className="bg-[#16161F] border border-gray-800 rounded-2xl p-12 text-center">
          <p className="text-gray-500 text-sm">No hay ciclos con gastos registrados.</p>
          <p className="text-gray-600 text-xs mt-1">Agrega gastos para ver el historial de ciclos.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {ciclos.map((ciclo) => {
            const isExpanded = expandedCiclo === ciclo.ciclo_inicio;
            const isLoadingThis = loadingCiclo === ciclo.ciclo_inicio;
            const gastosDelCiclo = cicloGastos[ciclo.ciclo_inicio];

            return (
              <div key={ciclo.ciclo_inicio} className="bg-[#16161F] border border-gray-800 rounded-2xl overflow-hidden">
                {/* Ciclo header row */}
                <button
                  onClick={() => toggleCiclo(ciclo.ciclo_inicio)}
                  className="w-full flex items-center justify-between px-6 py-5 hover:bg-[#1e2229] transition-colors text-left"
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <span className="flex-shrink-0">
                      {isExpanded
                        ? <LuChevronDown size={18} className="text-gray-400" />
                        : <LuChevronRight size={18} className="text-gray-400" />
                      }
                    </span>

                    {/* Fechas */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {formatCiclo(ciclo.ciclo_inicio, ciclo.ciclo_fin)}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Pago límite: {formatDateShort(ciclo.fecha_limite_pago)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 flex-shrink-0 ml-4">
                    {/* # transacciones */}
                    <div className="hidden sm:block text-right">
                      <p className="text-xs text-gray-500">{ciclo.num_gastos} gasto{ciclo.num_gastos !== 1 ? 's' : ''}</p>
                    </div>

                    {/* Total gastado */}
                    <div className="text-right">
                      <p className="text-sm font-bold text-[#BA2228]">{fmt(ciclo.total_gastado ?? 0)}</p>
                    </div>

                    {/* Badge estado */}
                    <span className={`px-3 py-1 text-xs font-bold rounded-full flex-shrink-0 ${estadoBadge[ciclo.estado] ?? estadoBadge.cerrado}`}>
                      {estadoLabel[ciclo.estado] ?? ciclo.estado}
                    </span>
                  </div>
                </button>

                {/* Detalle expandido */}
                {isExpanded && (
                  <div className="border-t border-gray-800/60">
                    {isLoadingThis ? (
                      <div className="px-6 py-6 text-sm text-gray-500">Cargando gastos...</div>
                    ) : !gastosDelCiclo || gastosDelCiclo.length === 0 ? (
                      <div className="px-6 py-6 text-sm text-gray-500">Sin gastos en este ciclo.</div>
                    ) : (
                      <div className="w-full overflow-x-auto">
                        <table className="min-w-[600px] w-full text-left">
                          <thead>
                            <tr className="bg-[#111118] border-b border-gray-800/60">
                              <th className="px-6 py-3 text-[10px] text-gray-600 uppercase tracking-widest font-bold">Fecha</th>
                              <th className="px-6 py-3 text-[10px] text-gray-600 uppercase tracking-widest font-bold">Nombre</th>
                              <th className="px-6 py-3 text-[10px] text-gray-600 uppercase tracking-widest font-bold">Categoría</th>
                              <th className="px-6 py-3 text-[10px] text-gray-600 uppercase tracking-widest font-bold">Nota</th>
                              <th className="px-6 py-3 text-[10px] text-gray-600 uppercase tracking-widest font-bold text-right">Monto</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-800/40">
                            {gastosDelCiclo.map((g) => (
                              <tr key={g.id} className="hover:bg-[#1e2229] transition-colors">
                                <td className="px-6 py-3 text-xs text-gray-400">
                                  {g.fecha ? formatDateShort(g.fecha) : ''}
                                </td>
                                <td className="px-6 py-3 text-sm text-gray-200 font-medium">{g.nombre ?? ''}</td>
                                <td className="px-6 py-3 text-xs text-gray-500">
                                  <span className="bg-gray-800/60 px-2 py-0.5 rounded-full">
                                    {g.categoria_nombre ?? 'Sin categoría'}
                                  </span>
                                </td>
                                <td className="px-6 py-3 text-xs text-gray-500 italic max-w-[160px] truncate">
                                  {g.detalles ?? ''}
                                </td>
                                <td className="px-6 py-3 text-sm font-bold text-[#BA2228] text-right">
                                  {fmt(g.cantidad ?? 0)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="bg-[#111118] border-t border-gray-800/60">
                              <td colSpan={4} className="px-6 py-3 text-xs text-gray-500 font-bold uppercase tracking-widest">
                                Total del ciclo
                              </td>
                              <td className="px-6 py-3 text-sm font-bold text-[#BA2228] text-right">
                                {fmt(gastosDelCiclo.reduce((s, g) => s + (g.cantidad ?? 0), 0))}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-[#16161F] border border-gray-800 rounded-2xl p-4">
      <p className="text-[10px] font-bold uppercase tracking-widest text-gray-600 mb-2">{label}</p>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
    </div>
  );
}
