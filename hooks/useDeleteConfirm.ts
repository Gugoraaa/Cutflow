import { useState } from 'react';

interface UseDeleteConfirmReturn<T> {
  isOpen: boolean;
  pendingId: T | null;
  request: (id: T) => void;
  cancel: () => void;
  confirm: () => Promise<void>;
}

/**
 * Centraliza el flujo de confirmación antes de eliminar un ítem.
 *
 * @param onDelete Callback asíncrono que recibe el id y ejecuta la eliminación.
 *
 * Usage:
 *   const del = useDeleteConfirm<number>(async (id) => {
 *     await supabase.from('gastos').delete().eq('id', id);
 *     reload();
 *   });
 *   // Mostrar botón: <button onClick={() => del.request(gasto.id)} />
 *   // Mostrar modal: <DeleteConfirmModal isOpen={del.isOpen} onConfirm={del.confirm} onCancel={del.cancel} />
 */
export function useDeleteConfirm<T>(
  onDelete: (id: T) => Promise<void>
): UseDeleteConfirmReturn<T> {
  const [isOpen, setIsOpen] = useState(false);
  const [pendingId, setPendingId] = useState<T | null>(null);

  const request = (id: T) => {
    setPendingId(id);
    setIsOpen(true);
  };

  const cancel = () => {
    setIsOpen(false);
    setPendingId(null);
  };

  const confirm = async () => {
    if (pendingId === null) return;
    await onDelete(pendingId);
    setIsOpen(false);
    setPendingId(null);
  };

  return { isOpen, pendingId, request, cancel, confirm };
}
