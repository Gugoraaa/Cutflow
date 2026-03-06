"use client";
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LuPlus, LuSearch, LuPencil, LuTrash2 } from "react-icons/lu";
import AddExpenseModal from '@/components/AddExpenseModal';
import { createClient } from "@/lib/supabase/client";

import { IoCloseOutline } from "react-icons/io5";

const formatDate = (fecha: string | null): string => {
  if (!fecha) return "";
  
  const date = new Date(fecha);
  
  return date.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC' 
  });
};

type GastoRow = {
  id: number;
  nombre: string | null;
  detalles: string | null;
  cantidad: number | null;
  fecha: string | null;
  categoria: number | null;
  categoriaNombre?: string | null;
};

type CategoriaRow = {
  id: number;
  nombre: string | null;
};

export default function GastosPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [gastos, setGastos] = useState<GastoRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingExpense, setEditingExpense] = useState<GastoRow | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [fechaFilter, setFechaFilter] = useState<string>("");

  const loadGastos = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    const supabase = createClient();
    const { data, error } = await supabase
      .from("gastos")
      .select("id,nombre,detalles,cantidad,fecha,categoria")
      .order("fecha", { ascending: false })
      .order("id", { ascending: false });

    if (error) {
      setLoadError(error.message);
      setGastos([]);
      setIsLoading(false);
      return;
    }

    const gastosRows = (data ?? []) as unknown as GastoRow[];

    const categoriaIds = Array.from(
      new Set(
        gastosRows
          .map((g) => g.categoria)
          .filter((id): id is number => typeof id === "number")
      )
    );

    if (categoriaIds.length > 0) {
      const { data: categoriasData, error: categoriasError } = await supabase
        .from("categorias")
        .select("id,nombre")
        .in("id", categoriaIds)
        .order("nombre", { ascending: true });

      if (categoriasError) {
        setLoadError(categoriasError.message);
        setGastos([]);
        setIsLoading(false);
        return;
      }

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
      setIsLoading(false);
      return;
    }

    setGastos(gastosRows);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadGastos();
  }, [loadGastos]);

  const filteredGastos = useMemo(() => {
    let filtered = gastos;
    
    const searchQuery = search.trim().toLowerCase();
    if (searchQuery) {
      filtered = filtered.filter((g) => {
        const nombre = (g.nombre ?? "").toLowerCase();
        const detalles = (g.detalles ?? "").toLowerCase();
        return nombre.includes(searchQuery) || detalles.includes(searchQuery);
      });
    }
    
    if (fechaFilter) {
      filtered = filtered.filter((g) => g.fecha === fechaFilter);
    }
    
    return filtered;
  }, [gastos, search, fechaFilter]);

  const total = useMemo(() => {
    return filteredGastos.reduce((acc, g) => acc + (typeof g.cantidad === "number" ? g.cantidad : 0), 0);
  }, [filteredGastos]);

  const handleEditExpense = (gasto: GastoRow) => {
    setEditingExpense(gasto);
    setIsModalOpen(true);
  };

  const handleDeleteExpense = async (id: number) => {
    setExpenseToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDeleteExpense = async () => {
    if (!expenseToDelete) return;
    
    const supabase = createClient();
    const { error } = await supabase.from("gastos").delete().eq("id", expenseToDelete);
    
    if (error) {
      setLoadError(error.message);
    } else {
      loadGastos();
    }
    
    setDeleteConfirmOpen(false);
    setExpenseToDelete(null);
  };

  const cancelDeleteExpense = () => {
    setDeleteConfirmOpen(false);
    setExpenseToDelete(null);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingExpense(null);
  };

  return (
    <div className="min-h-screen text-white p-4 sm:p-6 md:p-8">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2">Gastos</h1>
          <p className="text-gray-500 text-sm">Registra y administra todos tus gastos</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-[#3b82f6] hover:bg-[#2563eb] text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-blue-500/10 w-full sm:w-auto justify-center"
        >
          <LuPlus size={20} />
          Agregar Gasto
        </button>
      </div>

      <div className="mb-6">
        <p className="text-xs text-gray-500 mb-4 uppercase tracking-widest font-semibold">
          Mostrando {filteredGastos.length} gastos • Total:{" "}
          <span className="text-[#BA2228]">
            ${total.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </span>
        </p>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="relative">
            <LuSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-600" size={18} />
            <input 
              type="text" 
              placeholder="Buscar por nombre o nota..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#16161F] border border-gray-800 rounded-xl py-2.5 pl-11 pr-4 text-sm focus:outline-none focus:border-[#3b82f6] transition-colors"
            />
          </div>

          <select className="bg-[#16161F] border border-gray-800 rounded-xl px-4 py-2.5 text-sm text-gray-400 outline-none cursor-pointer hover:text-white focus:border-[#3b82f6] transition-colors">
            <option>Todas las categorías</option>
            <option>Comida y Restaurantes</option>
            <option>Transporte</option>
          </select>

          <input 
            type="date" 
            value={fechaFilter}
            onChange={(e) => setFechaFilter(e.target.value)}
            className="bg-[#16161F] border border-gray-800 rounded-xl px-4 py-2.5 text-sm text-gray-400 outline-none focus:border-[#3b82f6] transition-colors [color-scheme:dark] cursor-pointer" 
          />
        </div>
      </div>

      <div className="bg-[#16161F] border border-gray-800 rounded-2xl overflow-hidden">
        <div className="w-full overflow-x-auto">
          <table className="min-w-[720px] w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-gray-800 text-[10px] bg-[#111118] font-bold text-gray-500 uppercase tracking-widest">
              <th className="px-6 py-5">Fecha</th>
              <th className="px-6 py-5">Nombre</th>
              <th className="px-6 py-5">Categoría</th>
              <th className="px-6 py-5">Nota</th>
              <th className="px-6 py-5 text-right">Monto</th>
              <th className="px-6 py-5 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/50">
            {isLoading ? (
              <tr>
                <td className="px-6 py-6 text-sm text-gray-500" colSpan={6}>
                  Cargando...
                </td>
              </tr>
            ) : loadError ? (
              <tr>
                <td className="px-6 py-6 text-sm text-red-400" colSpan={6}>
                  {loadError}
                </td>
              </tr>
            ) : filteredGastos.length === 0 ? (
              <tr>
                <td className="px-6 py-6 text-sm text-gray-500" colSpan={6}>
                  Sin gastos.
                </td>
              </tr>
            ) : (
              filteredGastos.map((gasto) => (
                <tr key={gasto.id} className="hover:bg-[#1e2229] transition-colors group">
                  <td className="px-6 py-4 text-sm text-gray-300 font-medium">{formatDate(gasto.fecha)}</td>
                  <td className="px-6 py-4 text-sm text-gray-300 font-medium">{gasto.nombre ?? ""}</td>
                  <td className="px-6 py-4 text-sm text-gray-300">{gasto.categoriaNombre ?? ""}</td>
                  <td className="px-6 py-4 text-sm text-gray-400 italic">{gasto.detalles ?? ""}</td>
                  <td className="px-6 py-4 text-sm text-right font-bold text-[#BA2228]">
                    ${(gasto.cantidad ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-center gap-2 opacity-60 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => handleEditExpense(gasto)}
                        className="p-2 text-gray-500 hover:text-orange-400 hover:bg-orange-400/10 rounded-lg transition-all"
                      >
                        <LuPencil size={15} />
                      </button>
                      <button 
                        onClick={() => handleDeleteExpense(gasto.id)}
                        className="p-2 text-gray-500 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
                      >
                        <LuTrash2 size={15} />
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

      <AddExpenseModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onCreated={loadGastos}
        initialExpense={editingExpense}
      />

      {/* Delete Confirmation Dialog */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-[#121418] w-full max-w-sm rounded-3xl border border-[#1f2228] p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-white text-lg font-bold">Confirmar Eliminación</h3>
              <button 
                onClick={cancelDeleteExpense}
                className="text-gray-400 hover:text-white transition-colors"
              >
                <IoCloseOutline size={20} />
              </button>
            </div>
            
            <p className="text-gray-300 text-sm mb-6">
              ¿Estás seguro de que quieres eliminar este gasto? Esta acción no se puede deshacer.
            </p>
            
            <div className="flex justify-end gap-3">
              <button 
                onClick={cancelDeleteExpense}
                className="px-4 py-2 rounded-xl text-gray-400 font-medium hover:bg-white/5 transition-colors"
              >
                Cancelar
              </button>
              <button 
                onClick={confirmDeleteExpense}
                className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-xl font-bold transition-all"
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