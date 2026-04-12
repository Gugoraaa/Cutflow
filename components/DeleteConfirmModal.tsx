"use client";
import { IoCloseOutline } from "react-icons/io5";

interface DeleteConfirmModalProps {
  isOpen: boolean;
  /** Etiqueta del objeto a eliminar, e.g. "gasto", "ingreso" */
  entityLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteConfirmModal({
  isOpen,
  entityLabel,
  onConfirm,
  onCancel,
}: DeleteConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-[#121418] w-full max-w-sm rounded-3xl border border-[#1f2228] p-6 shadow-2xl">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-white text-lg font-bold">Confirmar Eliminación</h3>
          <button onClick={onCancel} className="text-gray-400 hover:text-white transition-colors">
            <IoCloseOutline size={20} />
          </button>
        </div>
        <p className="text-gray-300 text-sm mb-6">
          ¿Estás seguro de que quieres eliminar este {entityLabel}? Esta acción no se puede deshacer.
        </p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-gray-400 font-medium hover:bg-white/5 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-xl font-bold transition-all"
          >
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
}
