'use client';

import { useState } from 'react';
import { useTienda } from '@/context/TiendaContext';
import { X, SlidersHorizontal } from 'lucide-react';
import { MensajeToast } from '@/components/shared/Toast';
import { MetodoPago, MontosPorMetodo } from '@/types';
import { METODOS_PAGO, METODO_COLORS } from '@/utils/caja';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onNotify?: (mensaje: MensajeToast) => void;
}

type FormularioSaldos = Record<MetodoPago, string>;

const crearFormulario = (saldos: MontosPorMetodo): FormularioSaldos => {
  const formulario = {} as FormularioSaldos;
  METODOS_PAGO.forEach(({ value }) => {
    const monto = saldos[value] ?? 0;
    formulario[value] = monto === 0 ? '' : String(monto);
  });
  return formulario;
};

export default function ModalSaldosIniciales({ isOpen, onClose, onNotify }: Props) {
  const { saldosIniciales, guardarSaldosIniciales } = useTienda();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formulario, setFormulario] = useState<FormularioSaldos>(() => crearFormulario(saldosIniciales));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const saldos: MontosPorMetodo = {};
      METODOS_PAGO.forEach(({ value }) => {
        const monto = Number(formulario[value]);
        saldos[value] = Number.isFinite(monto) && monto > 0 ? Math.round(monto * 100) / 100 : 0;
      });

      await guardarSaldosIniciales(saldos);
      onClose();
      onNotify?.({ title: 'Saldos iniciales actualizados con éxito', type: 'success' });
    } catch (error) {
      console.error('Error guardando saldos iniciales:', error);
      onNotify?.({ title: 'Error al guardar los saldos iniciales', type: 'error' });
      if (!onNotify) alert('Error al guardar los saldos iniciales.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Definir saldos iniciales por método de pago"
      className="fixed inset-0 z-[70] flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200"
    >
      <div className="bg-superficie w-full max-w-xl rounded-t-3xl md:rounded-3xl border border-[var(--glass-border)] shadow-[var(--glass-shadow)] overflow-hidden flex flex-col max-h-[85dvh] sm:max-h-[90vh]">

        <div className="p-5 md:p-6 border-b border-[var(--glass-border)] flex justify-between items-center bg-[var(--glass-bg)]">
          <div className="flex items-center gap-3 text-acento-primario">
            <SlidersHorizontal size={24} />
            <h2 className="font-titulos text-xl font-bold">Saldos Iniciales</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar modal de saldos iniciales"
            className="p-2 rounded-full hover:bg-superficie-hover text-texto-secundario transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <div className="overflow-y-auto p-5 md:p-6 pb-[calc(2rem+env(safe-area-inset-bottom))] md:pb-6">
          <p className="text-xs text-texto-secundario mb-4 leading-relaxed">
            Define el monto con el que inicia cada método de pago. Estos valores se suman al
            saldo acumulado de la vista <b className="text-texto-primario">Total</b>.
          </p>

          <form id="saldosInicialesForm" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {METODOS_PAGO.map(({ value, label }) => (
              <div key={value} className="space-y-1.5">
                <label htmlFor={`saldo-inicial-${value}`} className="flex items-center gap-2 text-sm font-medium text-texto-secundario">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: METODO_COLORS[value] }} />
                  {label}
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-cifras font-bold text-texto-secundario">$</span>
                  <input
                    id={`saldo-inicial-${value}`}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={formulario[value]}
                    onChange={e => setFormulario({ ...formulario, [value]: e.target.value })}
                    className="w-full bg-fondo-principal border border-borde-sutil rounded-xl pl-8 pr-4 py-3 font-cifras font-bold text-texto-primario focus:outline-none focus:border-acento-primario transition-all"
                    placeholder="0.00"
                  />
                </div>
              </div>
            ))}
          </form>
        </div>

        <div className="p-5 border-t border-[var(--glass-border)] bg-[var(--glass-bg)] flex gap-3 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 px-6 py-3 rounded-xl font-medium text-texto-primario bg-[var(--glass-bg)] hover:bg-[var(--glass-border)] border border-[var(--glass-border)] transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="saldosInicialesForm"
            disabled={isSubmitting}
            className="flex-[2] px-8 py-3 rounded-xl font-bold bg-acento-primario text-fondo-principal shadow-lg shadow-acento-primario/20 hover:-translate-y-0.5 hover:shadow-acento-primario/40 active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <SlidersHorizontal size={20} />
            {isSubmitting ? 'Guardando...' : 'Guardar Saldos'}
          </button>
        </div>

      </div>
    </div>
  );
}
