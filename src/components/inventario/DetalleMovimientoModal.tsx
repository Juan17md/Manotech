'use client';

import { MovimientoHistorial } from '@/types';
import { formatearFechaMovimiento, obtenerResumenMovimiento, obtenerUnidadesMovimiento } from '@/utils/inventario';
import { ArrowDownToLine, ArrowUpFromLine, Calendar, PackageSearch, ShoppingCart, UserRound, X } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  movimiento: MovimientoHistorial | null;
}

const ETIQUETA_ORIGEN: Record<MovimientoHistorial['origen'], string> = {
  entrada: 'Entrada de mercancía',
  salida: 'Salida manual',
  venta: 'Venta',
};

export default function DetalleMovimientoModal({ isOpen, onClose, movimiento }: Props) {
  if (!isOpen || !movimiento) return null;

  const esEntrada = movimiento.origen === 'entrada';
  const esVenta = movimiento.origen === 'venta';

  const Icono = esVenta ? ShoppingCart : esEntrada ? ArrowDownToLine : ArrowUpFromLine;
  const colorIcono = esVenta
    ? 'bg-acento-primario/10 text-acento-primario'
    : esEntrada
      ? 'bg-exito/10 text-exito'
      : 'bg-acento-aviso/10 text-acento-aviso';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detalle de ${ETIQUETA_ORIGEN[movimiento.origen].toLowerCase()}`}
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200"
    >
      <div className="bg-superficie w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-[var(--glass-border)] shadow-[var(--glass-shadow)] overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="p-5 border-b border-[var(--glass-border)] flex justify-between items-start gap-3 bg-[var(--glass-bg)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${colorIcono}`}>
              <Icono size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="font-titulos text-lg font-bold text-texto-primario truncate">
                {ETIQUETA_ORIGEN[movimiento.origen]}
              </h3>
              <p className="text-xs text-texto-secundario flex items-center gap-1.5 mt-0.5">
                <Calendar size={12} aria-hidden="true" />
                {formatearFechaMovimiento(movimiento.fecha)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle del movimiento"
            className="p-2 rounded-full hover:bg-[var(--glass-border)] text-texto-secundario transition-colors shrink-0"
          >
            <X size={22} />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-4">
          {movimiento.anulada && (
            <div className="flex items-center gap-2 rounded-xl border border-peligro/25 bg-peligro/10 px-3 py-2 text-xs font-bold text-peligro">
              <PackageSearch size={14} aria-hidden="true" />
              Movimiento anulado: el stock ya fue revertido.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-borde-sutil bg-[var(--glass-bg)] p-3">
              <p className="text-[10px] uppercase tracking-wider text-texto-secundario">Unidades</p>
              <p className="font-cifras font-bold text-base text-texto-primario mt-0.5">
                {obtenerUnidadesMovimiento(movimiento)} und.
              </p>
            </div>
            <div className="rounded-xl border border-borde-sutil bg-[var(--glass-bg)] p-3">
              <p className="text-[10px] uppercase tracking-wider text-texto-secundario">Productos</p>
              <p className="font-bold text-texto-primario mt-0.5 truncate" title={obtenerResumenMovimiento(movimiento)}>
                {movimiento.items.length} artículo(s)
              </p>
            </div>
            {movimiento.motivo && (
              <div className="rounded-xl border border-borde-sutil bg-[var(--glass-bg)] p-3 sm:col-span-2">
                <p className="text-[10px] uppercase tracking-wider text-texto-secundario">Motivo</p>
                <p className="font-medium text-texto-primario mt-0.5">{movimiento.motivo}</p>
              </div>
            )}
            {movimiento.nota && (
              <div className="rounded-xl border border-borde-sutil bg-[var(--glass-bg)] p-3 sm:col-span-2">
                <p className="text-[10px] uppercase tracking-wider text-texto-secundario">Nota</p>
                <p className="font-medium text-texto-primario mt-0.5">{movimiento.nota}</p>
              </div>
            )}
            {movimiento.registradoPorEmail && (
              <div className="rounded-xl border border-borde-sutil bg-[var(--glass-bg)] p-3 sm:col-span-2 flex items-center gap-2">
                <UserRound size={14} className="text-texto-secundario shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-texto-secundario">Registrado por</p>
                  <p className="font-medium text-texto-primario truncate">{movimiento.registradoPorEmail}</p>
                </div>
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-texto-secundario mb-2">
              Detalle de productos
            </p>
            <div className="rounded-xl border border-borde-sutil overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-borde-sutil bg-superficie-hover text-[10px] font-bold uppercase tracking-wider text-texto-secundario">
                    <th className="py-2.5 px-3">Producto</th>
                    <th className="py-2.5 px-3 text-right">Cantidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde-sutil/70">
                  {movimiento.items.map((item, indice) => (
                    <tr key={`${item.productoId}-${indice}`}>
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-texto-primario text-xs sm:text-sm">{item.nombreProducto}</p>
                        {item.sku && (
                          <p className="text-[10px] text-texto-secundario font-cifras">SKU: {item.sku}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-cifras font-bold text-texto-primario whitespace-nowrap">
                        {esEntrada ? '+' : '-'}{item.cantidad} und.
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[var(--glass-border)] bg-[var(--glass-bg)] flex justify-end pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl font-bold text-texto-primario bg-[var(--glass-bg)] hover:bg-[var(--glass-border)] border border-[var(--glass-border)] transition-colors text-sm min-h-[44px]"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
