"use client";
import React from 'react';
import { LuCheck } from 'react-icons/lu';

export type Paso = 'upload' | 'analizando' | 'revision' | 'guardando' | 'exito';

const PASOS: { id: Paso; label: string }[] = [
  { id: 'upload',     label: 'Subir imagen' },
  { id: 'analizando', label: 'Analizando' },
  { id: 'revision',   label: 'Revisar' },
  { id: 'guardando',  label: 'Guardando' },
  { id: 'exito',      label: 'Listo' },
];

interface StepIndicatorProps {
  paso: Paso;
}

export default function StepIndicator({ paso }: StepIndicatorProps) {
  const idx = PASOS.findIndex((p) => p.id === paso);

  return (
    <div className="flex items-center gap-1 sm:gap-2">
      {PASOS.map((p, i) => (
        <React.Fragment key={p.id}>
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
            i < idx  ? 'bg-green-500/20 text-green-400' :
            i === idx ? 'bg-violet-500/20 text-violet-300 border border-violet-500/30' :
            'bg-gray-900 text-gray-600'
          }`}>
            {i < idx && <LuCheck size={12} />}
            <span className="hidden sm:inline">{p.label}</span>
            <span className="sm:hidden">{i + 1}</span>
          </div>
          {i < PASOS.length - 1 && (
            <div className={`flex-1 h-px max-w-[32px] ${i < idx ? 'bg-green-500/40' : 'bg-gray-800'}`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
