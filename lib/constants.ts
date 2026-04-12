// lib/constants.ts
// Mapas de estilos y etiquetas compartidos.
// Importar desde aquí en lugar de redefinir en cada página.

export const estadoBadge: Record<string, string> = {
  abierto: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
  cerrado: 'bg-gray-500/20 text-gray-400 border border-gray-500/30',
  vencido: 'bg-red-500/20 text-red-400 border border-red-500/30',
};

export const estadoLabel: Record<string, string> = {
  abierto: 'Abierto',
  cerrado: 'Cerrado',
  vencido: 'Vencido',
};

export const confianzaBadge: Record<string, string> = {
  alta:  'bg-green-500/20 text-green-400 border-green-500/30',
  media: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  baja:  'bg-red-500/20 text-red-400 border-red-500/30',
};

export const confianzaLabel: Record<string, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
};

/** Paleta de colores para gráficas de categorías */
export const CHART_COLORS = [
  '#3b82f6', '#10b981', '#ec4899', '#6366f1',
  '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4',
];
