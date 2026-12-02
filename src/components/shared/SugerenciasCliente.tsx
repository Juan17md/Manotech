'use client';

import { Cliente } from '@/types';
import { FileText, Phone, UserRound } from 'lucide-react';

interface Props {
  clientes: Cliente[];
  visible: boolean;
  onSeleccionar: (cliente: Cliente) => void;
}

/**
 * Lista flotante de coincidencias para autocompletar los datos del cliente.
 * Se usa con `onMouseDown` para completar antes de que el input pierda el foco.
 */
export default function SugerenciasCliente({ clientes, visible, onSeleccionar }: Props) {
  if (!visible || clientes.length === 0) return null;

  return (
    <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-xl border border-borde-sutil bg-superficie shadow-xl overflow-hidden">
      <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-texto-secundario bg-superficie-hover">
        Clientes encontrados
      </p>
      <ul className="max-h-52 overflow-y-auto">
        {clientes.map(cliente => (
          <li key={cliente.id}>
            <button
              type="button"
              onPointerDown={evento => {
                evento.preventDefault();
                onSeleccionar(cliente);
              }}
              className="w-full text-left px-3 py-2.5 hover:bg-acento-tenue transition-colors flex items-start gap-2.5 cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-acento-primario/10 text-acento-primario flex items-center justify-center shrink-0 mt-0.5">
                <UserRound size={14} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-texto-primario truncate">{cliente.nombre}</p>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5 text-[11px] text-texto-secundario">
                  {cliente.cedula && (
                    <span className="flex items-center gap-1">
                      <FileText size={10} aria-hidden="true" />
                      {cliente.cedula}
                    </span>
                  )}
                  {cliente.telefono && (
                    <span className="flex items-center gap-1">
                      <Phone size={10} aria-hidden="true" />
                      {cliente.telefono}
                    </span>
                  )}
                </div>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
