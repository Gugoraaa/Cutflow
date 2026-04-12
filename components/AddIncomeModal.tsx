"use client";
import React, { useEffect, useState } from 'react';
import { IoCloseOutline } from "react-icons/io5";
import { createClient } from "@/lib/supabase/client";
import { todayDateStr } from '@/lib/ciclos';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onIncomeCreated?: (newIncome?: { id: number; fecha: string | null; nombre: string | null; monto: number | null; estado: string | null }) => void;
  initialIncome?: {
    id: number;
    fecha: string | null;
    nombre: string | null;
    monto: number | null;
    estado: string | null;
  } | null;
  currentDeuda?: number; // deuda total actual para mostrar preview de saldo resultante
}

export default function AddIncomeModal({ isOpen, onClose, onIncomeCreated, initialIncome, currentDeuda }: ModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [monto, setMonto] = useState<string>("");
  const [fecha, setFecha] = useState<string>(todayDateStr());
  const [nombre, setNombre] = useState<string>("");
  const [estado, setEstado] = useState<string>("Recibido");

  const isEditing = Boolean(initialIncome?.id);

  // Preview de saldo resultante
  const montoNum = Number(monto);
  const showPreview = Number.isFinite(montoNum) && montoNum > 0 && estado === 'Recibido' && currentDeuda !== undefined;
  const saldoResultante = showPreview ? montoNum - (currentDeuda ?? 0) : null;

  useEffect(() => {
    if (!isOpen) return;
    setSubmitError(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    if (initialIncome?.id) {
      setMonto(typeof initialIncome.monto === "number" ? String(initialIncome.monto) : "");
      setFecha(initialIncome.fecha ?? todayDateStr());
      setNombre(initialIncome.nombre ?? "");
      setEstado(initialIncome.estado ?? "Recibido");
    } else {
      setMonto("");
      setFecha(todayDateStr());
      setNombre("");
      setEstado("Recibido");
    }
  }, [isOpen, initialIncome]);

  async function handleSubmit() {
    if (isSubmitting) return;
    setSubmitError(null);

    const montoNumber = Number(monto);

    if (!Number.isFinite(montoNumber) || montoNumber <= 0) {
      setSubmitError("Ingresa un monto válido.");
      return;
    }
    if (!fecha) {
      setSubmitError("Selecciona una fecha.");
      return;
    }
    if (!nombre.trim()) {
      setSubmitError("Ingresa un nombre para el ingreso.");
      return;
    }

    setIsSubmitting(true);
    const supabase = createClient();

    const payload = {
      nombre: nombre.trim(),
      monto: montoNumber,
      fecha,
      estado,
    };

    const { error } = isEditing
      ? await supabase.from("ingresos").update(payload).eq("id", initialIncome!.id)
      : await supabase.from("ingresos").insert(payload);

    if (error) {
      setSubmitError(error.message);
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    onIncomeCreated?.();
    onClose();
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="bg-[#16161F] w-full max-w-md rounded-[2rem] border border-[#23232F] p-8 shadow-2xl">

        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-[#F0F0F5] text-xl font-bold tracking-tight">
            {isEditing ? "Editar Ingreso" : "Agregar Ingreso"}
          </h2>
          <button onClick={onClose} className="text-[#8A8A9A] hover:text-[#F0F0F5] transition-colors p-1">
            <IoCloseOutline size={28} />
          </button>
        </div>

        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            {/* Monto */}
            <div className="space-y-2">
              <label className="block text-[#55556A] text-[10px] font-bold tracking-[0.2em] uppercase">Monto</label>
              <input
                type="number"
                placeholder="0.00"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                className="w-full bg-[#1A1A25] border border-[#23232F] rounded-2xl px-5 py-3 text-[#F0F0F5] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 transition-all placeholder:text-[#55556A]"
              />
              {/* Preview de saldo resultante */}
              {showPreview && saldoResultante !== null && (
                <p className={`text-[10px] mt-1 ${saldoResultante >= 0 ? 'text-green-400' : 'text-yellow-400'}`}>
                  {saldoResultante >= 0
                    ? `Cubre deuda + saldo a favor: $${saldoResultante.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                    : `Deuda restante: $${Math.abs(saldoResultante).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                  }
                </p>
              )}
            </div>
            {/* Fecha */}
            <div className="space-y-2">
              <label className="block text-[#55556A] text-[10px] font-bold tracking-[0.2em] uppercase">Fecha</label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full bg-[#1A1A25] border border-[#23232F] rounded-2xl px-5 py-3 text-[#F0F0F5] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 transition-all [color-scheme:dark]"
              />
            </div>
          </div>

          {/* Nombre */}
          <div className="space-y-2">
            <label className="block text-[#55556A] text-[10px] font-bold tracking-[0.2em] uppercase">Nombre</label>
            <textarea
              placeholder="Nombre del ingreso"
              rows={2}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full bg-[#1A1A25] border border-[#23232F] rounded-2xl px-5 py-3 text-[#F0F0F5] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 transition-all resize-none placeholder:text-[#55556A]"
            />
          </div>

          {/* Estado */}
          <div className="space-y-2">
            <label className="block text-[#55556A] text-[10px] font-bold tracking-[0.2em] uppercase">Estado</label>
            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
              className="w-full bg-[#1A1A25] border border-[#23232F] rounded-2xl px-5 py-3 text-[#F0F0F5] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 transition-all appearance-none"
            >
              <option value="Recibido">Recibido</option>
              <option value="Pendiente">Pendiente</option>
            </select>
          </div>
        </div>

        {submitError && (
          <div className="mt-4 text-xs text-red-400">{submitError}</div>
        )}

        <div className="flex justify-end gap-4 mt-10">
          <button
            onClick={onClose}
            className="px-6 py-3 rounded-2xl text-[#8A8A9A] font-bold hover:bg-white/5 transition-colors"
            disabled={isSubmitting}
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            className="bg-[#3B82F6] hover:bg-[#2563EB] text-white px-8 py-3 rounded-2xl font-bold transition-all shadow-lg shadow-[#3B82F6]/20 active:scale-95 disabled:opacity-60"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Guardando..." : isEditing ? "Actualizar" : "Agregar Ingreso"}
          </button>
        </div>
      </div>
    </div>
  );
}
