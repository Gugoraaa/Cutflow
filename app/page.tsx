"use client";
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, Area, AreaChart
} from 'recharts';
import {
  LuCreditCard, LuCircleAlert, LuTrendingDown, LuTrendingUp,
  LuCalendarDays, LuClock, LuChartBar, LuTarget
} from "react-icons/lu";
import { createClient } from "@/lib/supabase/client";
import { getCurrentCiclo, getPreviousCiclo, formatCicloLabel, formatFechaLimitePago } from '@/lib/ciclos';
import { calculateMetrics } from '@/lib/metricas';
import type { GastoRow, IngresoRow } from '@/lib/metricas';
import { fmt } from '@/lib/format';
import { buildCategoriaChartData, buildCiclosBarData, buildDeudaLineaData } from '@/lib/chartData';
import StatCard from '@/components/StatCard';
import type { CategoriaRow } from '@/types';

export default function Dashboard() {
  const [gastos, setGastos] = useState<GastoRow[]>([]);
  const [ingresos, setIngresos] = useState<IngresoRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cicloFilter, setCicloFilter] = useState<"current" | "previous">("current");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const supabase = createClient();

    try {
      const [gastosResult, ingresosResult, categoriasResult] = await Promise.all([
        supabase.from("gastos").select("id,nombre,detalles,cantidad,fecha,categoria").order("fecha", { ascending: false }),
        supabase.from("ingresos").select("id,fecha,nombre,monto,estado").order("fecha", { ascending: false }),
        supabase.from("categorias").select("id,nombre").order("nombre", { ascending: true }),
      ]);

      if (gastosResult.error) throw gastosResult.error;
      if (ingresosResult.error) throw ingresosResult.error;

      const categoriasData = (categoriasResult.data ?? []) as unknown as CategoriaRow[];
      const categoriaById = new Map(
        categoriasData.filter((c) => typeof c.id === "number").map((c) => [c.id, c.nombre ?? ""])
      );

      const gastosRows = (gastosResult.data ?? []) as unknown as GastoRow[];
      setGastos(
        gastosRows.map((g) => ({
          ...g,
          categoriaNombre: typeof g.categoria === "number" ? categoriaById.get(g.categoria) ?? null : null,
        }))
      );
      setIngresos((ingresosResult.data ?? []) as unknown as IngresoRow[]);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Error al cargar datos");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const metricas = useMemo(() => calculateMetrics(gastos, ingresos), [gastos, ingresos]);

  const cicloGrafica = useMemo(() => {
    const current = getCurrentCiclo();
    return cicloFilter === "previous" ? getPreviousCiclo(current) : current;
  }, [cicloFilter]);

  const dataCategorias  = useMemo(() => buildCategoriaChartData(gastos, cicloGrafica), [gastos, cicloGrafica]);
  const dataCiclosBar   = useMemo(() => buildCiclosBarData(gastos, ingresos), [gastos, ingresos]);
  const dataDeudaLinea  = useMemo(() => buildDeudaLineaData(gastos, ingresos), [gastos, ingresos]);

  const cicloActual = metricas.cicloActual;
  const dias = metricas.diasRestantes;

  const semaforoConfig = {
    verde:    { bg: 'bg-green-500/10', border: 'border-green-500/20', dot: 'bg-green-500', text: 'text-green-400', msg: 'Finanzas al día — sin deuda exigible pendiente' },
    amarillo: { bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', dot: 'bg-yellow-500', text: 'text-yellow-400', msg: `Atención — tienes $${metricas.gastosCicloActual.toLocaleString('en-US', { maximumFractionDigits: 0 })} en el ciclo actual sin vencer` },
    rojo:     { bg: 'bg-red-500/10', border: 'border-red-500/20', dot: 'bg-red-500', text: 'text-red-400', msg: `Deuda exigible pendiente — debes ${fmt(metricas.deudaExigible)} antes del día 22` },
  };
  const sem = semaforoConfig[metricas.semaforo];

  return (
    <div className="min-h-screen text-white p-4 sm:p-6 md:p-8 font-sans">
      {/* ── Header ── */}
      <header className="mb-6">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
          <div>
            <h1 className="text-3xl font-bold mb-1">Panel</h1>
            <p className="text-gray-400 text-sm">
              {formatCicloLabel(cicloActual)}
              <span className="mx-2 text-gray-700">•</span>
              Límite de pago: <span className="text-white font-semibold">{formatFechaLimitePago(cicloActual)}</span>
              {dias >= 0 && dias <= 10 && (
                <span className="ml-2 text-orange-400 font-medium">({dias}d)</span>
              )}
              {dias < 0 && (
                <span className="ml-2 text-red-400 font-medium">(vencido)</span>
              )}
            </p>
          </div>
          <select
            value={cicloFilter}
            onChange={(e) => setCicloFilter(e.target.value as "current" | "previous")}
            className="bg-[#16161F] border border-gray-800 rounded-xl px-4 py-2.5 text-sm text-gray-400 outline-none cursor-pointer hover:text-white focus:border-[#3b82f6] transition-colors"
          >
            <option value="current">Ciclo Actual</option>
            <option value="previous">Ciclo Anterior</option>
          </select>
        </div>
      </header>

      {isLoading ? (
        <div className="flex items-center justify-center py-24">
          <div className="text-gray-400 text-sm">Cargando datos...</div>
        </div>
      ) : loadError ? (
        <div className="flex items-center justify-center py-24">
          <div className="text-red-400 text-sm">Error: {loadError}</div>
        </div>
      ) : (
        <>
          {/* ── Semáforo ── */}
          <div className={`mb-6 px-5 py-3 rounded-xl border flex items-center gap-3 ${sem.bg} ${sem.border}`}>
            <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${sem.dot}`} />
            <span className={`text-sm font-medium ${sem.text}`}>{sem.msg}</span>
          </div>

          {/* ── 9 Stat Cards ── */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-9 gap-3 mb-8">
            <StatCard
              title="DEUDA TARJETA"
              amount={fmt(metricas.deudaTotalTarjeta)}
              sub="Balance total"
              icon={<LuCreditCard size={14} />}
              color={metricas.deudaTotalTarjeta > 0 ? "text-red-400" : "text-green-400"}
            />
            <StatCard
              title="PRÓXIMO PAGO"
              amount={fmt(metricas.proximoPago)}
              sub="Deuda exigible"
              icon={<LuCircleAlert size={14} />}
              color={metricas.proximoPago > 0 ? "text-orange-400" : "text-gray-400"}
            />
            <StatCard
              title="SALDO A FAVOR"
              amount={fmt(metricas.saldoAFavor)}
              sub="Crédito disponible"
              icon={<LuTrendingUp size={14} />}
              color={metricas.saldoAFavor > 0 ? "text-green-400" : "text-gray-500"}
            />
            <StatCard
              title="CICLO ACTUAL"
              amount={fmt(metricas.gastosCicloActual)}
              sub="Gastos sin vencer"
              icon={<LuTrendingDown size={14} />}
              color="text-blue-400"
            />
            <StatCard
              title="NO EXIGIBLE"
              amount={fmt(metricas.deudaNoExigible)}
              sub="Ciclo abierto"
              icon={<LuCalendarDays size={14} />}
              color="text-yellow-400"
            />
            <StatCard
              title="DÍAS PARA PAGO"
              amount={dias < 0 ? "Vencido" : `${dias}d`}
              sub={formatFechaLimitePago(cicloActual)}
              icon={<LuClock size={14} />}
              color={dias < 0 ? "text-red-400" : dias <= 5 ? "text-orange-400" : "text-gray-300"}
            />
            <StatCard
              title="PROMEDIO/DÍA"
              amount={fmt(metricas.promedioDiario)}
              sub={`${metricas.diasTranscurridos}d transcurridos`}
              icon={<LuChartBar size={14} />}
              color="text-gray-300"
            />
            <StatCard
              title="PROYECCIÓN"
              amount={fmt(metricas.proyeccionAlCierre)}
              sub="Al cierre del ciclo"
              icon={<LuTarget size={14} />}
              color={metricas.proyeccionAlCierre > metricas.allPagosTotal ? "text-orange-400" : "text-gray-300"}
            />
            <StatCard
              title="% CUBIERTO"
              amount={`${metricas.porcentajeCubierto.toFixed(1)}%`}
              sub="Pagos / Total gastos"
              icon={<LuTrendingUp size={14} />}
              color={metricas.porcentajeCubierto >= 100 ? "text-green-400" : metricas.porcentajeCubierto >= 70 ? "text-yellow-400" : "text-red-400"}
            />
          </div>

          {/* ── Gráficas: Donut + Barras ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Donut: categorías del ciclo */}
            <div className="bg-[#16161F] p-6 rounded-2xl border border-gray-800">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-base font-semibold">Gastos por Categoría</h3>
                <span className="text-xs text-gray-500">{formatCicloLabel(cicloGrafica)}</span>
              </div>
              {dataCategorias.length === 0 ? (
                <div className="h-[300px] flex items-center justify-center text-gray-600 text-sm">
                  Sin gastos en este ciclo
                </div>
              ) : (
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={dataCategorias} innerRadius={65} outerRadius={100} paddingAngle={4} dataKey="value">
                        {dataCategorias.map((entry, i) => (
                          <Cell key={`cell-${i}`} fill={entry.color} stroke="none" />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: '#16161F', borderRadius: '8px', border: '1px solid #374151', fontSize: 12 }}
                        formatter={(v: unknown) => [fmt(Number(v)), '']}
                      />
                      <Legend iconType="circle" iconSize={8} layout="horizontal" verticalAlign="bottom" align="center"
                        wrapperStyle={{ paddingTop: '16px', fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Barras: gastos vs pagos por ciclo */}
            <div className="bg-[#16161F] p-6 rounded-2xl border border-gray-800">
              <h3 className="text-base font-semibold mb-4">Gastos vs Pagos por Ciclo</h3>
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dataCiclosBar} barGap={4}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2d3139" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 11 }} dy={8} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 11 }}
                      tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      cursor={{ fill: '#ffffff06' }}
                      contentStyle={{ backgroundColor: '#16161F', border: '1px solid #374151', borderRadius: 8, fontSize: 12 }}
                      formatter={(v: unknown, name?: string) => [fmt(Number(v)), name === 'gastos' ? 'Gastos' : 'Ingresos rec.']}
                    />
                    <Bar dataKey="gastos" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={18} opacity={0.85} />
                    <Bar dataKey="pagos" fill="#22c55e" radius={[4, 4, 0, 0]} barSize={18} opacity={0.85} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* ── Línea: Evolución de deuda ── */}
          <div className="bg-[#16161F] p-6 rounded-2xl border border-gray-800">
            <h3 className="text-base font-semibold mb-4">Evolución de Deuda en Tarjeta</h3>
            {dataDeudaLinea.every(d => d.deuda === 0) ? (
              <div className="h-[200px] flex items-center justify-center text-gray-600 text-sm">
                Sin historial de deuda acumulada
              </div>
            ) : (
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dataDeudaLinea}>
                    <defs>
                      <linearGradient id="gradDeuda" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2d3139" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 11 }} dy={8} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 11 }}
                      tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#16161F', border: '1px solid #374151', borderRadius: 8, fontSize: 12 }}
                      formatter={(v: unknown) => [fmt(Number(v)), 'Deuda']}
                    />
                    <Area type="monotone" dataKey="deuda" stroke="#ef4444" strokeWidth={2}
                      fill="url(#gradDeuda)" dot={{ fill: '#ef4444', r: 3 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
