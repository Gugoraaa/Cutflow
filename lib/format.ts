// lib/format.ts
// Funciones de formato unificadas para toda la app.
// Importar desde aquí en lugar de definir fmt() o formatDate() localmente.

/** Formatea un número como moneda: $1,234.56 */
export function fmt(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Formatea una fecha 'YYYY-MM-DD' en español.
 * Por defecto usa mes abreviado: "1 ene. 2026"
 * Con month:'long': "1 enero 2026"
 * Siempre usa UTC para evitar drift de timezone.
 */
export function formatDate(
  fecha: string | null,
  options?: { month?: 'short' | 'long' }
): string {
  if (!fecha) return '';
  return new Date(fecha).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: options?.month ?? 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
