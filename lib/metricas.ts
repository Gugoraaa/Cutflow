// lib/metricas.ts
// Cálculos financieros puros para la app de tarjeta de crédito.
// Sin llamadas a Supabase — recibe arrays y devuelve métricas calculadas.

import { getCurrentCiclo, diasParaPago } from './ciclos';
import type { Ciclo } from './ciclos';

export interface GastoRow {
  id: number;
  nombre: string | null;
  detalles: string | null;
  cantidad: number | null;
  fecha: string | null;
  categoria: number | null;
  categoriaNombre?: string | null;
}

export interface IngresoRow {
  id: number;
  fecha: string | null;
  nombre: string | null;
  monto: number | null;
  estado: string | null;
}

export interface Metricas {
  // Totales globales (todos los tiempos)
  allGastosTotal: number;
  allPagosTotal: number;    // ingresos con estado='Recibido'

  // Posición neta
  net: number;              // allPagosTotal - allGastosTotal
  saldoAFavor: number;      // MAX(0, net) — si pagaste de más
  deudaTotalTarjeta: number; // MAX(0, -net) — balance pendiente en la tarjeta

  // Desglose por ciclo
  cicloActual: Ciclo;
  gastosCicloActual: number;   // gastos del ciclo abierto (no exigibles aún)
  deudaNoExigible: number;     // = gastosCicloActual

  // Deuda exigible (ciclos cerrados no pagados)
  gastosExigibles: number;     // SUM de gastos en ciclos anteriores al actual
  deudaExigible: number;       // MAX(0, gastosExigibles - allPagosTotal)
  proximoPago: number;         // = deudaExigible — lo que hay que pagar antes del día 22

  // Cobertura
  porcentajeCubierto: number;  // allPagosTotal / allGastosTotal * 100

  // Días para el pago del ciclo actual
  diasRestantes: number;

  // Proyección dentro del ciclo actual
  diasEnCiclo: number;
  diasTranscurridos: number;
  promedioDiario: number;
  proyeccionAlCierre: number;

  // Semáforo de salud financiera
  semaforo: 'verde' | 'amarillo' | 'rojo';
}

export function calculateMetrics(gastos: GastoRow[], ingresos: IngresoRow[]): Metricas {
  const cicloActual = getCurrentCiclo();

  // Totales globales
  const allGastosTotal = gastos.reduce((s, g) => s + (g.cantidad ?? 0), 0);
  const allPagosTotal  = ingresos
    .filter(i => i.estado === 'Recibido')
    .reduce((s, i) => s + (i.monto ?? 0), 0);

  const net               = allPagosTotal - allGastosTotal;
  const saldoAFavor       = Math.max(0, net);
  const deudaTotalTarjeta = Math.max(0, -net);

  // Gastos en el ciclo actual (abierto)
  const gastosCicloActual = gastos
    .filter(g => g.fecha && g.fecha >= cicloActual.inicio && g.fecha <= cicloActual.fin)
    .reduce((s, g) => s + (g.cantidad ?? 0), 0);

  // Gastos exigibles = en ciclos CERRADOS (antes del inicio del ciclo actual)
  const gastosExigibles = gastos
    .filter(g => g.fecha && g.fecha < cicloActual.inicio)
    .reduce((s, g) => s + (g.cantidad ?? 0), 0);

  const deudaExigible = Math.max(0, gastosExigibles - allPagosTotal);
  const proximoPago   = deudaExigible;

  const porcentajeCubierto = allGastosTotal > 0
    ? Math.min(100, (allPagosTotal / allGastosTotal) * 100)
    : 100;

  // Días para el pago
  const diasRestantes = diasParaPago(cicloActual);

  // Proyección dentro del ciclo actual
  const n = new Date();
  const [iy, im, id] = cicloActual.inicio.split('-').map(Number);
  const [fy, fm, fd] = cicloActual.fin.split('-').map(Number);
  const inicioMs = new Date(iy, im - 1, id).getTime();
  const finMs    = new Date(fy, fm - 1, fd).getTime();
  const todayMs  = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();

  const diasEnCiclo       = Math.round((finMs - inicioMs) / 86400000) + 1;
  const diasTranscurridos = Math.max(1, Math.round((todayMs - inicioMs) / 86400000) + 1);
  const promedioDiario    = gastosCicloActual / diasTranscurridos;
  const proyeccionAlCierre = promedioDiario * diasEnCiclo;

  // Semáforo
  let semaforo: 'verde' | 'amarillo' | 'rojo';
  if (deudaExigible > 0) {
    semaforo = 'rojo';      // hay deuda vencida o por vencer urgente
  } else if (deudaTotalTarjeta > 0) {
    semaforo = 'amarillo';  // hay gasto abierto sin pagar aún
  } else {
    semaforo = 'verde';     // al día o con saldo a favor
  }

  return {
    allGastosTotal,
    allPagosTotal,
    net,
    saldoAFavor,
    deudaTotalTarjeta,
    cicloActual,
    gastosCicloActual,
    deudaNoExigible: gastosCicloActual,
    gastosExigibles,
    deudaExigible,
    proximoPago,
    porcentajeCubierto,
    diasRestantes,
    diasEnCiclo,
    diasTranscurridos,
    promedioDiario,
    proyeccionAlCierre,
    semaforo,
  };
}
