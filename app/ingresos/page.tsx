"use client";
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { LuPlus, LuSearch, LuPencil, LuTrash2 } from "react-icons/lu";
import AddIncomeModal from '@/components/AddIncomeModal';
import { IoCloseOutline } from "react-icons/io5";
import { createClient } from "@/lib/supabase/client";
import { calculateMetrics } from '@/lib/metricas';
import type { GastoRow, IngresoRow } from '@/lib/metricas';

const formatDate = (fecha: string | null): string => {
  if (!fecha) return "";
  return new Date(fecha).toLocaleDateString('es-ES', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  });
};

const fmt = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

export default function IngresosPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [ingresos, setIngresos] = useState<IngresoRow[]>([]);
  const [gastos, setGastos] = useState<GastoRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingIncome, setEditingIncome] = useState<IngresoRow | null>(null);
  const [search, setSearch] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [incomeToDelete, setIncomeToDelete] = useState<number | null>(null);
  const [fechaFilter, setFechaFilter] = useState<string>("");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    const supabase = createClient();
    const [ingresosResult, gastosResult] = await Promise.all([
      supabase
        .from("ingresos")
        .select("id,fecha,nombre,monto,estado")
        .order("fecha", { ascending: false })
        .order("id", { ascending: false }),
      supabase
        .from("gastos")
        .select("id,nombre,cantidad,fecha,categoria,detalles")
        .order("fecha", { ascending: false }),
    ]);

    if (ingresosResult.error) {
      setLoadError(ingresosResult.error.message);
    } else {
      setIngresos((ingresosResult.data ?? []) as unknown as IngresoRow[]);
    }

    if (gastosResult.data) {
      setGastos((gastosResult.data ?? []) as unknown as GastoRow[]);
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const metricas = useMemo(() => calculateMetrics(gastos, ingresos), [gastos, ingresos]);

  const filteredIngresos = useMemo(() => {
    let filtered = ingresos;
    const nameQuery = search.trim().toLowerCase();
    if (nameQuery) {
      filtered = filtered.filter((i) => (i.nombre ?? "").toLowerCase().includes(nameQuery));
    }
    if (fechaFilter) {
      filtered = filtered.filter((i) => i.fecha === fechaFilter);
    }
    return filtered;
  }, [ingresos, search, fechaFilter]);

  const total = useMemo(() => {
    return filteredIngresos.reduce((acc, i) => acc + (i.monto ?? 0), 0);
  }, [filteredIngresos]);

  const handleEditIncome = (ingreso: IngresoRow) => {
    setEditingIncome(ingreso);
    setIsModalOpen(true);
  };

  const handleDeleteIncome = (id: number) => {
    setIncomeToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDeleteIncome = async () => {
    if (!incomeToDelete) return;
    const supabase = createClient();
    const { error } = await supabase.from("ingresos").delete().eq("id", incomeToDelete);
    if (error) {
      setLoadError(error.message);
    } else {
      loadData();
    }
    setDeleteConfirmOpen(false);
    setIncomeToDelete(null);
  };

  const cancelDeleteIncome = () => {
    setDeleteConfirmOpen(false);
    setIncomeToDelete(null);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingIncome(null);
  };

  return (
    <div className="min-h-screen p-4 sm:p-6 md:p-8 text-[#F0F0F5]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight mb-2">Ingresos</h1>
          <p className="text-sm font-medium text-[#8A8A9A]">Registra todas tus fuentes de ingreso y pagos a tarjeta</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-[#3B82F6] hover:bg-[#2563EB] text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-[0_10px_15px_-3px_rgba(59,130,246,0.25)] w-full sm:w-auto justify-center"
        >
          <LuPlus size={20} />
          Agregar Ingreso
        </button>
      </div>

      {/* Resumen financiero */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        <SummaryCard
          label="Deuda Total Tarjeta"
          value={fmt(metricas.deudaTotalTarjeta)}
          color={metricas.deudaTotalTarjeta > 0 ? "text-red-400" : "text-green-400"}
          sub={metricas.deudaTotalTarjeta === 0 ? "Al corriente" : "Balance pendiente"}
        />
        <SummaryCard
          label="Total Pagado"
          value={fmt(metricas.allPagosTotal)}
          color="text-green-400"
          sub="Ingresos recibidos"
        />
        <SummaryCard
          label="Próximo Pago"
          value={fmt(metricas.proximoPago)}
          color={metricas.proximoPago > 0 ? "text-orange-400" : "text-gray-400"}
          sub="Deuda exigible"
        />
        <SummaryCard
          label="Saldo a Favor"
          value={fmt(metricas.saldoAFavor)}
          color={metricas.saldoAFavor > 0 ? "text-blue-400" : "text-gray-500"}
          sub={metricas.saldoAFavor > 0 ? "Crédito disponible" : "Sin saldo extra"}
        />
      </div>

      {/* Filtros */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-5">
          <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#55556A]">
            Mostrando {filteredIngresos.length} registros • Total:{" "}
          </span>
          <span className="text-sm font-bold text-[#22C55E]">${total.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="relative lg:col-span-1">
            <LuSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-[#55556A]" size={18} />
            <input
              type="text"
              placeholder="Buscar por nombre..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#1A1A25] border border-[#23232F] rounded-2xl py-3 pl-12 pr-4 text-sm text-[#F0F0F5] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 transition-all placeholder:text-[#55556A]"
            />
          </div>
          <input
            type="date"
            value={fechaFilter}
            onChange={(e) => setFechaFilter(e.target.value)}
            className="bg-[#1A1A25] border border-[#23232F] rounded-2xl px-4 py-3 text-sm text-[#8A8A9A] [color-scheme:dark] outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
          />
          {fechaFilter && (
            <button
              onClick={() => setFechaFilter("")}
              className="bg-[#1A1A25] border border-[#23232F] rounded-2xl px-4 py-3 text-sm text-[#8A8A9A] hover:bg-white/5 transition-colors outline-none"
            >
              Limpiar fecha
            </button>
          )}
        </div>
      </div>

      {/* Tabla */}
      <div className="bg-[#16161F] border border-[#23232F] rounded-[2rem] overflow-hidden shadow-2xl shadow-black/40">
        <div className="w-full overflow-x-auto">
          <table className="min-w-[720px] w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#23232F] bg-white/[0.01]">
                <th className="px-8 py-6 text-[10px] font-bold uppercase tracking-[0.2em] text-[#55556A]">Fecha</th>
                <th className="px-8 py-6 text-[10px] font-bold uppercase tracking-[0.2em] text-[#55556A]">Nombre</th>
                <th className="px-8 py-6 text-[10px] font-bold uppercase tracking-[0.2em] text-center text-[#55556A]">Estado</th>
                <th className="px-8 py-6 text-[10px] font-bold uppercase tracking-[0.2em] text-right text-[#55556A]">Monto</th>
                <th className="px-8 py-6 text-[10px] font-bold uppercase tracking-[0.2em] text-center text-[#55556A]">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2A38]">
              {isLoading ? (
                <tr><td className="px-8 py-6 text-sm text-gray-500" colSpan={5}>Cargando...</td></tr>
              ) : loadError ? (
                <tr><td className="px-8 py-6 text-sm text-red-400" colSpan={5}>{loadError}</td></tr>
              ) : filteredIngresos.length === 0 ? (
                <tr>
                  <td className="px-8 py-10 text-center text-sm text-gray-500" colSpan={5}>
                    Sin ingresos registrados.
                  </td>
                </tr>
              ) : (
                filteredIngresos.map((ingreso: IngresoRow) => (
                  <tr key={ingreso.id} className="hover:bg-[#1C1C28] transition-all group">
                    <td className="px-8 py-5 text-sm font-medium text-[#8A8A9A] group-hover:text-[#F0F0F5]">
                      {formatDate(ingreso.fecha)}
                    </td>
                    <td className="px-8 py-5 text-sm text-[#F0F0F5] font-medium">{ingreso.nombre}</td>
                    <td className="px-8 py-5 text-center">
                      <span className={`inline-flex px-3 py-1 text-xs font-bold rounded-full ${
                        ingreso.estado === 'Recibido'
                          ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                          : 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                      }`}>
                        {ingreso.estado || 'Pendiente'}
                      </span>
                    </td>
                    <td className="px-8 py-5 text-sm text-right font-bold text-[#22C55E]">
                      +${(ingreso.monto ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-8 py-5">
                      <div className="flex justify-center gap-4 opacity-30 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleEditIncome(ingreso)}
                          className="p-2 hover:bg-white/5 rounded-lg transition-colors text-[#8A8A9A] hover:text-[#3B82F6]"
                        >
                          <LuPencil size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteIncome(ingreso.id)}
                          className="p-2 hover:bg-white/5 rounded-lg transition-colors text-[#8A8A9A] hover:text-[#EF4444]"
                        >
                          <LuTrash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AddIncomeModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onIncomeCreated={loadData}
        initialIncome={editingIncome}
        currentDeuda={metricas.deudaTotalTarjeta}
      />

      {deleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="bg-[#16161F] w-full max-w-sm rounded-[2rem] border border-[#23232F] p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-[#F0F0F5] text-lg font-bold">Confirmar Eliminación</h3>
              <button onClick={cancelDeleteIncome} className="text-[#8A8A9A] hover:text-[#F0F0F5] transition-colors">
                <IoCloseOutline size={20} />
              </button>
            </div>
            <p className="text-gray-300 text-sm mb-6">
              ¿Estás seguro de que quieres eliminar este ingreso? Esta acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={cancelDeleteIncome}
                className="px-4 py-2 rounded-2xl text-[#8A8A9A] font-bold hover:bg-white/5 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDeleteIncome}
                className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-2xl font-bold transition-all"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface SummaryCardProps {
  label: string;
  value: string;
  color: string;
  sub: string;
}

function SummaryCard({ label, value, color, sub }: SummaryCardProps) {
  return (
    <div className="bg-[#16161F] border border-[#23232F] rounded-2xl p-4">
      <p className="text-[10px] font-bold uppercase tracking-widest text-[#55556A] mb-2">{label}</p>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
      <p className="text-[11px] text-[#55556A] mt-1">{sub}</p>
    </div>
  );
}
