// lib/ciclos.ts
// Única fuente de verdad para lógica de ciclos de tarjeta de crédito.
// Regla: día 12 inicia ciclo → cierra día 11 del mes siguiente → pago límite día 22 del mes de cierre.

export interface Ciclo {
  inicio: string;          // 'YYYY-MM-DD'
  fin: string;             // 'YYYY-MM-DD'
  fechaLimitePago: string; // 'YYYY-MM-DD'
}

export const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function toDateStr(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/**
 * Devuelve el ciclo de tarjeta al que pertenece una fecha dada (string 'YYYY-MM-DD').
 *
 * Lógica:
 * - Si día >= 12: ciclo = mes actual día 12 → mes siguiente día 11, pago mes siguiente día 22
 * - Si día < 12:  ciclo = mes anterior día 12 → mes actual día 11,  pago mes actual día 22
 */
export function getCicloForDate(dateStr: string): Ciclo {
  const [year, month, day] = dateStr.split('-').map(Number);

  if (day >= 12) {
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear  = month === 12 ? year + 1 : year;
    return {
      inicio:          toDateStr(year, month, 12),
      fin:             toDateStr(nextYear, nextMonth, 11),
      fechaLimitePago: toDateStr(nextYear, nextMonth, 22),
    };
  } else {
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear  = month === 1 ? year - 1 : year;
    return {
      inicio:          toDateStr(prevYear, prevMonth, 12),
      fin:             toDateStr(year, month, 11),
      fechaLimitePago: toDateStr(year, month, 22),
    };
  }
}

/** Ciclo que contiene la fecha de hoy (usando fecha local, sin drift de timezone). */
export function getCurrentCiclo(): Ciclo {
  const n = new Date();
  return getCicloForDate(toDateStr(n.getFullYear(), n.getMonth() + 1, n.getDate()));
}

/** Ciclo inmediatamente anterior al ciclo dado. */
export function getPreviousCiclo(ciclo: Ciclo): Ciclo {
  // El día antes de ciclo.inicio cae siempre en el ciclo anterior (es el día 11)
  const [y, m, d] = ciclo.inicio.split('-').map(Number);
  const prev = new Date(y, m - 1, d - 1);
  return getCicloForDate(
    toDateStr(prev.getFullYear(), prev.getMonth() + 1, prev.getDate())
  );
}

/** Etiqueta legible del ciclo: "12 mar – 11 abr 2026" */
export function formatCicloLabel(ciclo: Ciclo): string {
  const [sy, sm] = ciclo.inicio.split('-').map(Number);
  const [ey, em, ed] = ciclo.fin.split('-').map(Number);
  const yearSuffix = sy === ey ? ` ${ey}` : ` ${sy}–${ey}`;
  return `12 ${MESES[sm - 1]} – ${ed} ${MESES[em - 1]}${yearSuffix}`;
}

/** Fecha límite de pago formateada: "22 abr 2026" */
export function formatFechaLimitePago(ciclo: Ciclo): string {
  const [y, m, d] = ciclo.fechaLimitePago.split('-').map(Number);
  return `${d} ${MESES[m - 1]} ${y}`;
}

/** Días restantes hasta la fecha límite de pago del ciclo. Negativo si ya venció. */
export function diasParaPago(ciclo: Ciclo): number {
  const n = new Date();
  const today = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
  const [py, pm, pd] = ciclo.fechaLimitePago.split('-').map(Number);
  const pagoMs = new Date(py, pm - 1, pd).getTime();
  return Math.round((pagoMs - today) / 86400000);
}

/** Fecha de hoy como string 'YYYY-MM-DD' sin drift de timezone. */
export function todayDateStr(): string {
  const n = new Date();
  return toDateStr(n.getFullYear(), n.getMonth() + 1, n.getDate());
}
