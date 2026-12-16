'use client';

import { useMemo, useState } from 'react';
import { BarChart3, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTienda } from '@/context/TiendaContext';
import {
  esSemanaActual, formatearRangoCorto, getInicioSemana,
  getInicioSemanaMasAntigua, getSemanaAnterior, getSemanaSiguiente,
} from '@/utils/fechas';
import { calcularComparativaSemanal } from '@/utils/estadisticas';
import ComparativaSemanal from '@/components/estadisticas/ComparativaSemanal';

const SEMANAS_COMPARADAS = 4;

export default function EstadisticasPage() {
  const { ventas } = useTienda();
  const [semanaFinal, setSemanaFinal] = useState(() => getInicioSemana(new Date()));

  const semanas = useMemo(
    () => calcularComparativaSemanal(ventas, semanaFinal, SEMANAS_COMPARADAS),
    [ventas, semanaFinal]
  );

  const inicioVentana = semanas[0]?.inicio ?? semanaFinal;
  const finVentana = semanas[semanas.length - 1]?.fin ?? semanaFinal;

  const diasConVentas = useMemo(
    () => semanas.reduce((acc, semana) => acc + semana.dias.filter(dia => dia.monto > 0).length, 0),
    [semanas]
  );

  const inicioSemanaMasAntigua = useMemo(
    () => getInicioSemanaMasAntigua(ventas.map(venta => venta.fecha)),
    [ventas]
  );

  const sinHistorial = inicioSemanaMasAntigua === null;
  const esInicioDelHistorial =
    inicioSemanaMasAntigua !== null && inicioVentana.getTime() <= inicioSemanaMasAntigua.getTime();

  const noEsSemanaActual = !esSemanaActual(semanaFinal);

  const irVentanaAnterior = () => setSemanaFinal(semana => getSemanaAnterior(semana));
  const irVentanaSiguiente = () => setSemanaFinal(semana => getSemanaSiguiente(semana));
  const irSemanaActual = () => setSemanaFinal(getInicioSemana(new Date()));

  return (
    <div className="space-y-4 md:space-y-6">

      {/* Cabecera */}
      <div className="min-w-0">
        <h2 className="font-titulos font-bold text-2xl sm:text-3xl text-texto-primario">Estadísticas</h2>
        <p className="text-texto-secundario mt-1 text-sm sm:text-base">
          Comparativa de ventas diarias de las últimas {SEMANAS_COMPARADAS} semanas.
        </p>
      </div>

      {/* Selector de ventana */}
      <div className="flex items-center justify-between glass-panel px-4 py-3 rounded-xl">
        <button
          onClick={irVentanaAnterior}
          disabled={sinHistorial || esInicioDelHistorial}
          className="p-2 rounded-lg hover:bg-superficie-hover text-texto-secundario hover:text-texto-primario transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="Ventana anterior"
        >
          <ChevronLeft size={20} />
        </button>

        <div className="flex flex-col items-center gap-1">
          {!noEsSemanaActual && (
            <span className="text-[10px] font-bold text-exito bg-exito/10 px-2 py-0.5 rounded-md tracking-wide">Semana Actual</span>
          )}
          {esInicioDelHistorial && (
            <span className="text-[10px] font-bold text-texto-secundario bg-superficie-hover border border-borde-sutil px-2 py-0.5 rounded-md tracking-wide">Inicio del historial</span>
          )}
          <span className="text-[10px] font-bold uppercase tracking-wide text-texto-secundario">
            Ventana de {SEMANAS_COMPARADAS} semanas
          </span>
          <span className="font-titulos font-bold text-base text-texto-primario">
            {formatearRangoCorto(inicioVentana, finVentana)}
          </span>
          {noEsSemanaActual && (
            <button
              onClick={irSemanaActual}
              className="text-[10px] font-bold text-acento-primario bg-acento-primario/10 px-2.5 py-1 rounded-md hover:bg-acento-primario/20 transition-colors tracking-wide"
            >
              ← Volver a Semana Actual
            </button>
          )}
        </div>

        <button
          onClick={irVentanaSiguiente}
          disabled={!noEsSemanaActual}
          className="p-2 rounded-lg hover:bg-superficie-hover text-texto-secundario hover:text-texto-primario transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="Ventana siguiente"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* Contenido */}
      {diasConVentas === 0 ? (
        <div className="glass-panel p-10 rounded-2xl flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 rounded-full bg-superficie-hover flex items-center justify-center text-texto-secundario mb-3">
            <BarChart3 size={22} />
          </div>
          <h3 className="text-sm font-bold text-texto-primario">Sin ventas en este período</h3>
          <p className="text-xs text-texto-secundario mt-1 max-w-sm">
            No hay ventas registradas entre {formatearRangoCorto(inicioVentana, finVentana)}.
            Usa las flechas para revisar otras semanas.
          </p>
        </div>
      ) : (
        <ComparativaSemanal semanas={semanas} />
      )}

      <p className="text-[11px] text-texto-secundario">
        Montos en USD cobrados, incluyen el incremento de los pagos en Bs. Las ventas anuladas no se contabilizan.
      </p>

    </div>
  );
}
