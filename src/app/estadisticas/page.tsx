'use client';

import { useMemo, useState } from 'react';
import { BarChart3, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTienda } from '@/context/TiendaContext';
import {
  esSemanaActual, formatearSemana, getInicioSemana,
  getInicioSemanaMasAntigua, getSemanaAnterior, getSemanaSiguiente,
} from '@/utils/fechas';
import { calcularSemanaVentasDiarias } from '@/utils/estadisticas';
import VentasDiariasSemana from '@/components/estadisticas/VentasDiariasSemana';

export default function EstadisticasPage() {
  const { ventas } = useTienda();
  const [semanaSeleccionada, setSemanaSeleccionada] = useState(() => getInicioSemana(new Date()));

  const semana = useMemo(
    () => calcularSemanaVentasDiarias(ventas, semanaSeleccionada),
    [ventas, semanaSeleccionada]
  );

  const diasConVentas = useMemo(
    () => semana.dias.filter(dia => dia.monto > 0).length,
    [semana]
  );

  const inicioSemanaMasAntigua = useMemo(
    () => getInicioSemanaMasAntigua(ventas.map(venta => venta.fecha)),
    [ventas]
  );

  const sinHistorial = inicioSemanaMasAntigua === null;
  const esInicioDelHistorial =
    inicioSemanaMasAntigua !== null && semanaSeleccionada.getTime() <= inicioSemanaMasAntigua.getTime();

  const noEsSemanaActual = !esSemanaActual(semanaSeleccionada);

  const irSemanaAnterior = () => setSemanaSeleccionada(fecha => getSemanaAnterior(fecha));
  const irSemanaSiguiente = () => setSemanaSeleccionada(fecha => getSemanaSiguiente(fecha));
  const irSemanaActual = () => setSemanaSeleccionada(getInicioSemana(new Date()));

  return (
    <div className="space-y-4 md:space-y-6">

      {/* Cabecera */}
      <div className="min-w-0">
        <h2 className="font-titulos font-bold text-2xl sm:text-3xl text-texto-primario">Estadísticas</h2>
        <p className="text-texto-secundario mt-1 text-sm sm:text-base">
          Ventas diarias de la semana seleccionada.
        </p>
      </div>

      {/* Selector de semana */}
      <div className="flex items-center justify-between glass-panel px-4 py-3 rounded-xl">
        <button
          onClick={irSemanaAnterior}
          disabled={sinHistorial || esInicioDelHistorial}
          className="p-2 rounded-lg hover:bg-superficie-hover text-texto-secundario hover:text-texto-primario transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="Semana anterior"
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
          <span className="font-titulos font-bold text-base text-texto-primario">
            {formatearSemana(semanaSeleccionada)}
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
          onClick={irSemanaSiguiente}
          disabled={!noEsSemanaActual}
          className="p-2 rounded-lg hover:bg-superficie-hover text-texto-secundario hover:text-texto-primario transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="Semana siguiente"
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
          <h3 className="text-sm font-bold text-texto-primario">Sin ventas en esta semana</h3>
          <p className="text-xs text-texto-secundario mt-1 max-w-sm">
            No hay ventas registradas en {semana.etiquetaLarga.toLowerCase()}.
            Usa las flechas para revisar otras semanas.
          </p>
        </div>
      ) : (
        <VentasDiariasSemana semana={semana} />
      )}

      <p className="text-[11px] text-texto-secundario">
        Montos en USD cobrados, incluyen el incremento de los pagos en Bs. Las ventas anuladas no se contabilizan.
      </p>

    </div>
  );
}
