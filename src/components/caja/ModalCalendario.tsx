'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getInicioDia } from '@/utils/fechas';

interface Props {
  isOpen: boolean;
  fechaSeleccionada: Date;
  fechaMinima?: Date | null;
  fechaMaxima?: Date;
  onSeleccionar: (fecha: Date) => void;
  onClose: () => void;
}

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const capitalizar = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1);

export default function ModalCalendario({
  isOpen,
  fechaSeleccionada,
  fechaMinima,
  fechaMaxima,
  onSeleccionar,
  onClose,
}: Props) {
  const [mesVisible, setMesVisible] = useState(
    () => new Date(fechaSeleccionada.getFullYear(), fechaSeleccionada.getMonth(), 1)
  );

  useEffect(() => {
    if (!isOpen) return;
    const manejarTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [isOpen, onClose]);

  const { totalDias, offsetLunes } = useMemo(() => {
    const anio = mesVisible.getFullYear();
    const mes = mesVisible.getMonth();
    const primerDiaSemana = new Date(anio, mes, 1).getDay();
    return {
      totalDias: new Date(anio, mes + 1, 0).getDate(),
      offsetLunes: (primerDiaSemana + 6) % 7,
    };
  }, [mesVisible]);

  if (!isOpen) return null;

  const anio = mesVisible.getFullYear();
  const mes = mesVisible.getMonth();
  const minimo = fechaMinima ? getInicioDia(fechaMinima).getTime() : null;
  const maximo = fechaMaxima ? getInicioDia(fechaMaxima).getTime() : null;
  const diaSeleccionado = getInicioDia(fechaSeleccionada).getTime();
  const hoy = getInicioDia(new Date()).getTime();

  const mesAnteriorDisponible =
    minimo === null || new Date(anio, mes, 0).getTime() >= minimo;
  const mesSiguienteDisponible =
    maximo === null || new Date(anio, mes + 1, 1).getTime() <= maximo;
  const hoyDisponible =
    (minimo === null || hoy >= minimo) && (maximo === null || hoy <= maximo);

  const irMesAnterior = () => setMesVisible(new Date(anio, mes - 1, 1));
  const irMesSiguiente = () => setMesVisible(new Date(anio, mes + 1, 1));

  const seleccionar = (fecha: Date) => {
    onSeleccionar(getInicioDia(fecha));
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Seleccionar día para el saldo diario"
      className="fixed inset-0 z-[70] flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200"
    >
      <div className="bg-superficie w-full max-w-sm rounded-t-3xl md:rounded-3xl border border-[var(--glass-border)] shadow-[var(--glass-shadow)] overflow-hidden flex flex-col">

        <div className="p-5 border-b border-[var(--glass-border)] flex justify-between items-center bg-[var(--glass-bg)]">
          <div className="flex items-center gap-3 text-acento-primario">
            <CalendarDays size={22} />
            <h2 className="font-titulos text-lg font-bold">Elegir día</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar calendario"
            className="p-2 rounded-full hover:bg-superficie-hover text-texto-secundario transition-colors"
          >
            <X size={22} />
          </button>
        </div>

        <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-5 space-y-4">
          <div className="flex items-center justify-between">
            <button
              onClick={irMesAnterior}
              disabled={!mesAnteriorDisponible}
              aria-label="Mes anterior"
              className="p-2 rounded-lg hover:bg-superficie-hover text-texto-secundario hover:text-texto-primario transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={20} />
            </button>
            <span className="font-titulos font-bold text-base text-texto-primario">
              {capitalizar(mesVisible.toLocaleDateString('es-VE', { month: 'long', year: 'numeric' }))}
            </span>
            <button
              onClick={irMesSiguiente}
              disabled={!mesSiguienteDisponible}
              aria-label="Mes siguiente"
              className="p-2 rounded-lg hover:bg-superficie-hover text-texto-secundario hover:text-texto-primario transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {DIAS_SEMANA.map(dia => (
              <span key={dia} className="text-[10px] font-bold uppercase tracking-wide text-texto-secundario py-1">
                {dia}
              </span>
            ))}

            {Array.from({ length: offsetLunes }).map((_, indice) => (
              <span key={`vacio-${indice}`} aria-hidden="true" />
            ))}

            {Array.from({ length: totalDias }).map((_, indice) => {
              const dia = indice + 1;
              const fecha = new Date(anio, mes, dia);
              const tiempo = fecha.getTime();
              const deshabilitado =
                (minimo !== null && tiempo < minimo) || (maximo !== null && tiempo > maximo);
              const seleccionado = tiempo === diaSeleccionado;
              const esHoy = tiempo === hoy;

              return (
                <button
                  key={dia}
                  type="button"
                  disabled={deshabilitado}
                  onClick={() => seleccionar(fecha)}
                  aria-label={capitalizar(fecha.toLocaleDateString('es-VE', {
                    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
                  }))}
                  aria-pressed={seleccionado}
                  aria-current={esHoy ? 'date' : undefined}
                  className={`aspect-square rounded-lg text-sm font-cifras font-bold transition-all ${
                    seleccionado
                      ? 'bg-acento-primario text-white shadow-md shadow-acento-primario/25'
                      : esHoy
                        ? 'text-acento-primario border border-acento-primario/40 hover:bg-acento-primario/10'
                        : 'text-texto-primario hover:bg-superficie-hover'
                  } disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent`}
                >
                  {dia}
                </button>
              );
            })}
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={() => seleccionar(new Date())}
              disabled={!hoyDisponible}
              className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold bg-acento-primario/10 text-acento-primario hover:bg-acento-primario/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium text-texto-primario bg-[var(--glass-bg)] hover:bg-[var(--glass-border)] border border-[var(--glass-border)] transition-colors"
            >
              Cerrar
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
