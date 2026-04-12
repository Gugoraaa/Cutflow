import { useState } from 'react';

interface UseModalReturn<T> {
  isOpen: boolean;
  editingItem: T | null;
  /** Abre el modal. Pasa un item para modo edición, o nada para modo creación. */
  open: (item?: T) => void;
  close: () => void;
}

/**
 * Centraliza el estado de apertura/cierre de un modal y el item en edición.
 *
 * Usage:
 *   const modal = useModal<GastoRow>();
 *   // Crear: <button onClick={() => modal.open()} />
 *   // Editar: <button onClick={() => modal.open(gasto)} />
 *   // Modal: <AddExpenseModal isOpen={modal.isOpen} onClose={modal.close} initialExpense={modal.editingItem} />
 */
export function useModal<T>(): UseModalReturn<T> {
  const [isOpen, setIsOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<T | null>(null);

  const open = (item?: T) => {
    setEditingItem(item ?? null);
    setIsOpen(true);
  };

  const close = () => {
    setIsOpen(false);
    setEditingItem(null);
  };

  return { isOpen, editingItem, open, close };
}
