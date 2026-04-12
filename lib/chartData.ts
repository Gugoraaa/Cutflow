// lib/chartData.ts
// Funciones puras para preparar datos de gráficas Recharts.
// Sin efectos secundarios ni llamadas a Supabase.

import { getCurrentCiclo, getPreviousCiclo, MESES } from './ciclos';
import type { Ciclo } from './ciclos';
import type { GastoRow, IngresoRow } from './metricas';
import { CHART_COLORS } from './constants';

export interface CategoriaChartItem {
  name: string;
  value: number;
  color: string;
}

export interface CicloBarItem {
  name: string;
  gastos: number;
  pagos: number;
}

export interface DeudaLineaItem {
  name: string;
  deuda: number;
  pagado: number;
}

/** Datos para el donut de categorías del ciclo dado. */
export function buildCategoriaChartData(
  gastos: GastoRow[],
  ciclo: Ciclo,
  maxSlices = 7
): CategoriaChartItem[] {
  const catData: Record<string, number> = {};
  for (const g of gastos) {
    if (g.fecha && g.fecha >= ciclo.inicio && g.fecha <= ciclo.fin) {
      const cat = g.categoriaNombre || 'Sin categoría';
      catData[cat] = (catData[cat] || 0) + (g.cantidad ?? 0);
    }
  }
  return Object.entries(catData)
    .map(([name, value], i) => ({ name, value, color: CHART_COLORS[i % CHART_COLORS.length] }))
    .sort((a, b) => b.value - a.value)
    .slice(0, maxSlices);
}

/** Datos para el BarChart de gastos vs pagos en los últimos N ciclos. */
export function buildCiclosBarData(
  gastos: GastoRow[],
  ingresos: IngresoRow[],
  numCiclos = 6
): CicloBarItem[] {
  const result: CicloBarItem[] = [];
  let c = getCurrentCiclo();

  for (let i = 0; i < numCiclos; i++) {
    const totalGastos = gastos
      .filter((g) => g.fecha && g.fecha >= c.inicio && g.fecha <= c.fin)
      .reduce((s, g) => s + (g.cantidad ?? 0), 0);
    const totalPagos = ingresos
      .filter((p) => p.estado === 'Recibido' && p.fecha && p.fecha >= c.inicio && p.fecha <= c.fin)
      .reduce((s, p) => s + (p.monto ?? 0), 0);

    const [, sm] = c.inicio.split('-').map(Number);
    result.unshift({ name: MESES[sm - 1], gastos: totalGastos, pagos: totalPagos });
    c = getPreviousCiclo(c);
  }

  return result;
}

/** Datos para el AreaChart de evolución de deuda por ciclo. */
export function buildDeudaLineaData(
  gastos: GastoRow[],
  ingresos: IngresoRow[],
  numCiclos = 6
): DeudaLineaItem[] {
  const ciclos: Ciclo[] = [];
  let c = getCurrentCiclo();
  for (let i = 0; i < numCiclos; i++) { ciclos.unshift(c); c = getPreviousCiclo(c); }

  return ciclos.map((ciclo) => {
    const gastosHasta = gastos
      .filter((g) => g.fecha && g.fecha <= ciclo.fin)
      .reduce((s, g) => s + (g.cantidad ?? 0), 0);
    const pagosHasta = ingresos
      .filter((p) => p.estado === 'Recibido' && p.fecha && p.fecha <= ciclo.fin)
      .reduce((s, p) => s + (p.monto ?? 0), 0);
    const [, sm] = ciclo.fin.split('-').map(Number);
    return {
      name: MESES[sm - 1],
      deuda: Math.max(0, gastosHasta - pagosHasta),
      pagado: pagosHasta,
    };
  });
}
