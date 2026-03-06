"use client";
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend 
} from 'recharts';

import { FaArrowTrendDown, FaArrowTrendUp, FaWallet } from "react-icons/fa6";
import { MdOutlineWatchLater } from "react-icons/md";
import { createClient } from "@/lib/supabase/client";

type GastoRow = {
  id: number;
  nombre: string | null;
  detalles: string | null;
  cantidad: number | null;
  fecha: string | null;
  categoria: number | null;
  categoriaNombre?: string | null;
};

type IngresoRow = {
  id: number;
  fecha: string | null;
  nombre: string | null;
  monto: number | null;
  estado: string | null;
};

type CategoriaRow = {
  id: number;
  nombre: string | null;
};

export default function Dashboard() {
  const [gastos, setGastos] = useState<GastoRow[]>([]);
  const [ingresos, setIngresos] = useState<IngresoRow[]>([]);
  const [categorias, setCategorias] = useState<CategoriaRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cicloFilter, setCicloFilter] = useState<string>("current");
  const now = new Date();

  const getCicloRange = (ciclo: string) => {
    const now = new Date();
    let startDateStr, endDateStr, cicloLabel;

    if (ciclo === "current") {
      const startDate = new Date(now.getFullYear(), now.getMonth() - 1, 12);
      const endDate = new Date(now.getFullYear(), now.getMonth(), 11);
      
      startDateStr = startDate.toISOString().split('T')[0];
      endDateStr = endDate.toISOString().split('T')[0];
      
      cicloLabel = `${startDate.getDate()} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][startDate.getMonth()]} – ${endDate.getDate()} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][endDate.getMonth()]} ${now.getFullYear()}`;
    } else if (ciclo === "previous") {
      const startDate = new Date(now.getFullYear(), now.getMonth() - 2, 12);
      const endDate = new Date(now.getFullYear(), now.getMonth() - 1, 11);
      
      startDateStr = startDate.toISOString().split('T')[0];
      endDateStr = endDate.toISOString().split('T')[0];
      
      cicloLabel = `${startDate.getDate()} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][startDate.getMonth()]} – ${endDate.getDate()} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][endDate.getMonth()]} ${startDate.getFullYear()}`;
    } else {
      startDateStr = "2000-01-01";
      endDateStr = "2100-12-31";
      cicloLabel = "Todos los ciclos";
    }

    return { startDate: startDateStr, endDate: endDateStr, cicloLabel };
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    
    const supabase = createClient();
    
    try {
      const { data: gastosData, error: gastosError } = await supabase
        .from("gastos")
        .select("id,nombre,detalles,cantidad,fecha,categoria")
        .order("fecha", { ascending: false });

      if (gastosError) throw gastosError;

      const { data: ingresosData, error: ingresosError } = await supabase
        .from("ingresos")
        .select("id,fecha,nombre,monto,estado")
        .order("fecha", { ascending: false });

      if (ingresosError) throw ingresosError;

      const { data: categoriasData, error: categoriasError } = await supabase
        .from("categorias")
        .select("id,nombre")
        .order("nombre", { ascending: true });

      if (categoriasError) throw categoriasError;

      const gastosRows = (gastosData ?? []) as unknown as GastoRow[];
      const categoriaIds = Array.from(
        new Set(
          gastosRows
            .map((g) => g.categoria)
            .filter((id): id is number => typeof id === "number")
        )
      );

      if (categoriaIds.length > 0) {
        const categoriaById = new Map(
          ((categoriasData ?? []) as unknown as CategoriaRow[])
            .filter((c) => typeof c.id === "number")
            .map((c) => [c.id, c.nombre ?? ""])
        );

        setGastos(
          gastosRows.map((g) => ({
            ...g,
            categoriaNombre:
              typeof g.categoria === "number" ? categoriaById.get(g.categoria) ?? null : null,
          }))
        );
      } else {
        setGastos(gastosRows);
      }

      setIngresos((ingresosData ?? []) as unknown as IngresoRow[]);
      setCategorias((categoriasData ?? []) as unknown as CategoriaRow[]);
      
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Error loading data");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const accumulatedBalance = useMemo(() => {
    if (cicloFilter === "all") return 0;
    
    let balance = 0;
    const { startDate: currentStartDate } = getCicloRange(cicloFilter);
    
    gastos.forEach(g => {
      if (!g.fecha) return;
      if (g.fecha < currentStartDate) {
        balance -= (g.cantidad ?? 0);
      }
    });
    
    ingresos.forEach(i => {
      if (!i.fecha) return;
      if (i.fecha < currentStartDate) {
        balance += (i.monto ?? 0);
      }
    });
    
    return balance;
  }, [gastos, ingresos, cicloFilter]);

  const metrics = useMemo(() => {
    const { startDate, endDate } = getCicloRange(cicloFilter);
    
    const filteredGastos = gastos.filter(g => {
      if (!g.fecha) return false;
      return g.fecha >= startDate && g.fecha <= endDate;
    });
    
    const filteredIngresos = ingresos.filter(i => {
      if (!i.fecha) return false;
      return i.fecha >= startDate && i.fecha <= endDate;
    });

    const totalGastos = filteredGastos.reduce((acc, g) => acc + (g.cantidad ?? 0), 0);
    const totalIngresos = filteredIngresos.reduce((acc, i) => acc + (i.monto ?? 0), 0);
    const ingresosRecibidos = filteredIngresos
      .filter(i => i.estado === 'Recibido')
      .reduce((acc, i) => acc + (i.monto ?? 0), 0);
    const ingresosPendientes = filteredIngresos
      .filter(i => i.estado === 'Pendiente')
      .reduce((acc, i) => acc + (i.monto ?? 0), 0);

    const balanceRecibido = ingresosRecibidos - totalGastos + accumulatedBalance;
    const balanceEsperado = totalIngresos - totalGastos + accumulatedBalance;

    return {
      totalGastos,
      totalIngresos,
      ingresosRecibidos,
      ingresosPendientes,
      balanceRecibido,
      balanceEsperado,
      accumulatedBalance
    };
  }, [gastos, ingresos, cicloFilter, accumulatedBalance]);

  const dataGastosSemana = useMemo(() => {
    const { startDate, endDate } = getCicloRange(cicloFilter);
    const weeklyData: { [key: string]: number } = {};
    
    gastos.forEach(gasto => {
      if (gasto.fecha) {
        if (gasto.fecha >= startDate && gasto.fecha <= endDate) {
          
          const [year, month, day] = gasto.fecha.split('-').map(Number);
          const date = new Date(year, month - 1, day);
          
          const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
          const weekNumber = Math.ceil(((date.getTime() - firstDayOfYear.getTime()) / (7 * 24 * 60 * 60 * 1000)) + firstDayOfYear.getDay() / 7);
          
          const weekStart = new Date(date.getFullYear(), 0, 1 + (weekNumber - 1) * 7);
          weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
          const weekEnd = new Date(weekStart);
          weekEnd.setDate(weekEnd.getDate() + 6);
          
          const formatDate = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}`;
          const weekKey = `${formatDate(weekStart)} - ${formatDate(weekEnd)}`;
          
          weeklyData[weekKey] = (weeklyData[weekKey] || 0) + (gasto.cantidad ?? 0);
        }
      }
    });

    return Object.entries(weeklyData)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-4)
      .map(([name, total]) => ({ name, total }));
  }, [gastos, cicloFilter]);

  const dataCategorias = useMemo(() => {
    const { startDate, endDate } = getCicloRange(cicloFilter);
    const categoryData: { [key: string]: number } = {};
    
    gastos.forEach(gasto => {
      if (gasto.fecha) {
        if (gasto.fecha >= startDate && gasto.fecha <= endDate) {
          const category = gasto.categoriaNombre || 'Sin categoría';
          categoryData[category] = (categoryData[category] || 0) + (gasto.cantidad ?? 0);
        }
      }
    });

    const colors = ['#3b82f6', '#10b981', '#ec4899', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];
    
    return Object.entries(categoryData)
      .map(([name, value], index) => ({
        name,
        value,
        color: colors[index % colors.length]
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 7); 
  }, [gastos, cicloFilter]);
  return (
    <div className="min-h-screen  text-white p-8 font-sans">
      <header className="mb-8">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
          <div>
            <h1 className="text-3xl font-bold mb-1">Panel</h1>
            <p className="text-gray-400 text-sm">
              {getCicloRange(cicloFilter).cicloLabel}  •  Próximo corte: {new Date(now.getFullYear(), now.getMonth(), 12).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
          <select 
            value={cicloFilter}
            onChange={(e) => setCicloFilter(e.target.value)}
            className="bg-[#16161F] border border-gray-800 rounded-xl px-4 py-2.5 text-sm text-gray-400 outline-none cursor-pointer hover:text-white focus:border-[#3b82f6] transition-colors"
          >
            <option value="current">Ciclo Actual</option>
            <option value="previous">Ciclo Anterior</option>
            <option value="all">Todos los Ciclos</option>
          </select>
        </div>
      </header>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-gray-400">Cargando datos...</div>
        </div>
      ) : loadError ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-red-400">Error: {loadError}</div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
            <StatCard 
              title="TOTAL GASTADO" 
              amount={`$${metrics.totalGastos.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} 
              subtitle="Ciclo actual" 
              icon={<FaArrowTrendDown className="text-gray-400" />} 
              color="text-red-500" 
            />
            <StatCard 
              title="INGRESOS RECIBIDOS" 
              amount={`$${metrics.ingresosRecibidos.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} 
              subtitle="Dinero disponible" 
              icon={<FaArrowTrendUp className="text-gray-400" />} 
              color="text-green-500" 
            />
            <StatCard 
              title="BALANCE CICLO" 
              amount={`$${(metrics.ingresosRecibidos - metrics.totalGastos).toLocaleString('en-US', { minimumFractionDigits: 2 })}`} 
              subtitle="Recibidos - Gastos del ciclo" 
              icon={<FaWallet className="text-gray-400" />} 
              color={(metrics.ingresosRecibidos - metrics.totalGastos) >= 0 ? "text-green-500" : "text-red-500"} 
            />
            <StatCard 
              title="INGRESOS PENDIENTES" 
              amount={`$${metrics.ingresosPendientes.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} 
              subtitle="Por recibir" 
              icon={<MdOutlineWatchLater className="text-gray-400 text-lg" />} 
              color="text-blue-500" 
            />
            <StatCard 
              title="BALANCE TOTAL" 
              amount={`$${metrics.balanceRecibido.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} 
              subtitle="Balance ciclo + Saldo acumulado" 
              icon={<FaWallet className="text-gray-400" />} 
              color={metrics.balanceRecibido >= 0 ? "text-green-500" : "text-red-500"} 
            />
            <StatCard 
              title="BALANCE ESPERADO" 
              amount={`$${metrics.balanceEsperado.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} 
              subtitle="Todos los ingresos - Gastos + Acumulado" 
              icon={<FaWallet className="text-gray-400" />} 
              color={metrics.balanceEsperado >= 0 ? "text-green-500" : "text-red-500"} 
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#16161F] p-6 rounded-2xl border border-gray-800">
              <h3 className="text-lg font-semibold mb-6">Gastos por Categoría</h3>
              <div className="h-[350px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={dataCategorias}
                      innerRadius={75}
                      outerRadius={110}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {dataCategorias.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#16161F', borderRadius: '8px', border: '1px solid #374151' }}
                    />
                    <Legend iconType="rect" layout="horizontal" verticalAlign="bottom" align="center" wrapperStyle={{ paddingTop: '20px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#16161F] p-6 rounded-2xl border border-gray-800">
              <h3 className="text-lg font-semibold mb-6">Gastos por Semana</h3>
              <div className="h-[350px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dataGastosSemana}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2d3139" />
                    <XAxis 
                      dataKey="name" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#9ca3af', fontSize: 12}} 
                      dy={10}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#9ca3af', fontSize: 12}} 
                    />
                    <Tooltip 
                      cursor={{fill: '#ffffff08'}} 
                      contentStyle={{backgroundColor: '#16161F', border: '1px solid #374151'}}
                    />
                    <Bar dataKey="total" fill="#3b82f6" radius={[6, 6, 0, 0]} barSize={55} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

interface StatCardProps {
  title: string;
  amount: string;
  subtitle: string;
  icon: React.ReactNode;
  color: string;
}

function StatCard({ title, amount, subtitle, icon, color }: StatCardProps) {
  return (
    <div className="bg-[#16161F] p-6 rounded-2xl border border-gray-800 flex flex-col justify-between hover:bg-[#1e2229] transition-colors cursor-default">
      <div>
        <div className="flex items-center gap-2 text-gray-400 text-[10px] font-bold mb-4 tracking-widest">
          {icon}
          <span>{title}</span>
        </div>
        <div className={`text-3xl font-bold mb-1 ${color}`}>
          {amount}
        </div>
      </div>
      <p className="text-gray-500 text-xs mt-2">{subtitle}</p>
    </div>
  );
}