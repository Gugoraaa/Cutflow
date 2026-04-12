// types/index.ts
// Tipos compartidos entre páginas y componentes.
// Importar desde '@/types' en lugar de redefinir localmente.

export interface CategoriaRow {
  id: number;
  nombre: string | null;
}

export interface TransaccionIA {
  nombre: string;
  cantidad: number;
  fecha: string;
  categoria_sugerida: string;
  confianza_categoria: 'alta' | 'media' | 'baja';
  notas?: string;
  categoria_id: number | null;
  patron_normalizado: string;
}

export interface TransaccionEditable extends TransaccionIA {
  uid: string;                   // id local para React key
  incluir: boolean;              // si el usuario quiere guardar esta fila
  categoria_id_editada: number | null;
  nombre_editado: string;
  cantidad_editada: string;
  fecha_editada: string;
}

export interface CicloResumen {
  ciclo_inicio: string;
  ciclo_fin: string;
  fecha_limite_pago: string;
  num_gastos: number;
  total_gastado: number;
  estado: 'abierto' | 'cerrado' | 'vencido';
}

export interface GastoDelCiclo {
  id: number;
  nombre: string | null;
  cantidad: number | null;
  fecha: string | null;
  categoria_nombre: string | null;
  detalles: string | null;
}
