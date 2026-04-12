"use client";
import React, { useEffect, useState } from 'react';
import { IoCloseOutline } from "react-icons/io5";
import { createClient } from "@/lib/supabase/client";
import { getCicloForDate, formatCicloLabel, todayDateStr } from '@/lib/ciclos';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
  initialExpense?: {
    id: number;
    nombre: string | null;
    cantidad: number | null;
    fecha: string | null;
    categoria: number | null;
    detalles: string | null;
  } | null;
}

export default function AddExpenseModal({ isOpen, onClose, onCreated, initialExpense }: ModalProps) {
  const [categorias, setCategorias] = useState<Array<{ id: number; nombre: string }>>([]);
  const [isLoadingCategorias, setIsLoadingCategorias] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [cantidad, setCantidad] = useState<string>("");
  const [fecha, setFecha] = useState<string>(todayDateStr());
  const [categoriaId, setCategoriaId] = useState<string>("");
  const [nombre, setNombre] = useState<string>("");
  const [detalles, setDetalles] = useState<string>("");

  const isEditing = Boolean(initialExpense?.id);

  // Ciclo al que pertenece la fecha ingresada
  const cicloPreview = fecha ? getCicloForDate(fecha) : null;

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    async function loadCategorias() {
      setIsLoadingCategorias(true);
      const supabase = createClient();
      const { data, error } = await supabase
        .from("categorias")
        .select("id,nombre")
        .order("nombre", { ascending: true });

      if (!cancelled) {
        if (!error && Array.isArray(data)) {
          setCategorias(
            data
              .map((row) => ({ id: row?.id, nombre: row?.nombre }))
              .filter(
                (row): row is { id: number; nombre: string } =>
                  typeof row.id === "number" && typeof row.nombre === "string" && row.nombre.length > 0
              )
          );
        }
        setIsLoadingCategorias(false);
      }
    }

    loadCategorias();
    return () => { cancelled = true; };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setSubmitError(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    if (initialExpense?.id) {
      setCantidad(typeof initialExpense.cantidad === "number" ? String(initialExpense.cantidad) : "");
      setFecha(initialExpense.fecha ?? todayDateStr());
      setCategoriaId(typeof initialExpense.categoria === "number" ? String(initialExpense.categoria) : "");
      setNombre(initialExpense.nombre ?? "");
      setDetalles(initialExpense.detalles ?? "");
    } else {
      setCantidad("");
      setFecha(todayDateStr());
      setCategoriaId("");
      setNombre("");
      setDetalles("");
    }
  }, [isOpen, initialExpense]);

  async function handleSubmit() {
    if (isSubmitting) return;
    setSubmitError(null);

    const cantidadNumber = Number(cantidad);
    const categoriaNumber = Number(categoriaId);

    if (!Number.isFinite(cantidadNumber) || cantidadNumber <= 0) {
      setSubmitError("Ingresa un monto válido.");
      return;
    }
    if (!fecha) {
      setSubmitError("Selecciona una fecha.");
      return;
    }
    if (!Number.isFinite(categoriaNumber) || categoriaNumber === 0) {
      setSubmitError("Selecciona una categoría.");
      return;
    }
    if (!nombre.trim()) {
      setSubmitError("Ingresa un nombre para el gasto.");
      return;
    }

    setIsSubmitting(true);
    const supabase = createClient();

    const payload = {
      nombre: nombre.trim(),
      detalles: detalles?.trim() ? detalles.trim() : null,
      cantidad: cantidadNumber,
      categoria: categoriaNumber,
      fecha,
    };

    const { error } = isEditing
      ? await supabase.from("gastos").update(payload).eq("id", initialExpense!.id)
      : await supabase.from("gastos").insert(payload);

    if (error) {
      setSubmitError(error.message);
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    onCreated?.();
    onClose();
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-[#121418] w-full max-w-md rounded-3xl border border-[#1f2228] p-6 shadow-2xl">

        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-white text-lg font-bold">{isEditing ? "Editar Gasto" : "Agregar Gasto"}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <IoCloseOutline size={24} />
          </button>
        </div>

        <div className="space-y-5">
          {/* Nombre */}
          <div>
            <label className="block text-gray-500 text-[10px] font-bold tracking-widest uppercase mb-2">Nombre</label>
            <input
              type="text"
              placeholder="Nombre del gasto"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full bg-[#09090b] border border-[#1f2228] rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#3b82f6] transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Monto */}
            <div>
              <label className="block text-gray-500 text-[10px] font-bold tracking-widest uppercase mb-2">Monto</label>
              <input
                type="number"
                placeholder="0.00"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                className="w-full bg-[#09090b] border border-[#1f2228] rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#3b82f6] transition-colors"
              />
            </div>
            {/* Fecha */}
            <div>
              <label className="block text-gray-500 text-[10px] font-bold tracking-widest uppercase mb-2">Fecha</label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full bg-[#09090b] border border-[#1f2228] rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#3b82f6] transition-colors [color-scheme:dark]"
              />
              {/* Preview del ciclo al que pertenece esta fecha */}
              {cicloPreview && (
                <p className="text-[10px] text-blue-400 mt-1 truncate">
                  Ciclo: {formatCicloLabel(cicloPreview)}
                </p>
              )}
            </div>
          </div>

          {/* Categoría */}
          <div>
            <label className="block text-gray-500 text-[10px] font-bold tracking-widest uppercase mb-2">Categoría</label>
            <select
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
              className="w-full bg-[#09090b] border border-[#1f2228] rounded-xl px-4 py-2.5 text-gray-400 focus:outline-none focus:border-[#3b82f6] transition-colors appearance-none"
            >
              {isLoadingCategorias ? (
                <option disabled>Cargando...</option>
              ) : (
                <>
                  <option value="" disabled>Seleccionar categoría</option>
                  {categorias.map((cat) => (
                    <option key={cat.id} value={String(cat.id)}>{cat.nombre}</option>
                  ))}
                </>
              )}
            </select>
          </div>

          {/* Nota */}
          <div>
            <label className="block text-gray-500 text-[10px] font-bold tracking-widest uppercase mb-2">Nota</label>
            <textarea
              placeholder="¿En qué fue este gasto?"
              rows={2}
              value={detalles}
              onChange={(e) => setDetalles(e.target.value)}
              className="w-full bg-[#09090b] border border-[#1f2228] rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#3b82f6] transition-colors resize-none"
            />
          </div>
        </div>

        {submitError && (
          <div className="mt-4 text-xs text-red-400">{submitError}</div>
        )}

        <div className="flex justify-end gap-3 mt-8">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl text-gray-400 font-medium hover:bg-white/5 transition-colors"
            disabled={isSubmitting}
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            className="bg-[#3b82f6] hover:bg-[#2563eb] text-white px-6 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-blue-500/20 disabled:opacity-60"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Guardando..." : isEditing ? "Actualizar" : "Agregar Gasto"}
          </button>
        </div>
      </div>
    </div>
  );
}
