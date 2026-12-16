'use client';

import { useMemo, useSyncExternalStore } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { useTheme } from '@/components/providers/ThemeProvider';
import { DIAS_SEMANA_CORTOS, DIAS_SEMANA_LARGOS, SemanaComparada } from '@/utils/estadisticas';

export const COLORES_SEMANAS = ['#C4B5FD', '#A78BFA', '#8B5CF6', '#7D44DA'];

interface Props {
  semanas: SemanaComparada[];
}

export default function ComparativaSemanal({ semanas }: Props) {
  const { theme } = useTheme();
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const filas = useMemo(
    () => DIAS_SEMANA_CORTOS.map((dia, indiceDia) => {
      const fila: Record<string, string | number> = { dia };
      semanas.forEach((semana, indiceSemana) => {
        fila[`s${indiceSemana}`] = semana.dias[indiceDia]?.monto ?? 0;
      });
      return fila;
    }),
    [semanas]
  );

  const totalPeriodo = useMemo(
    () => semanas.reduce((acc, semana) => acc + semana.total, 0),
    [semanas]
  );

  const tooltipStyle: React.CSSProperties = {
    background: 'var(--color-superficie)',
    border: '1px solid var(--glass-border)',
    borderRadius: '12px',
    padding: '8px 12px',
    boxShadow: 'var(--glass-shadow)',
  };

  const gridStroke = theme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';

  return (
    <div className="space-y-3 md:space-y-4">

      {/* Gráfica comparativa */}
      <div className="glass-panel p-5 md:p-6 rounded-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h3 className="font-titulos font-bold text-lg text-texto-primario">Ventas diarias por semana</h3>
            <p className="text-xs text-texto-secundario mt-0.5">
              Monto cobrado en USD · las ventas anuladas no se contabilizan.
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wide text-texto-secundario">Total del período</p>
            <p className="font-cifras font-bold text-lg text-texto-primario">${totalPeriodo.toFixed(2)}</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="h-72 min-w-[560px]">
            {!isMounted ? (
              <div className="flex items-center justify-center h-full">
                <div className="w-6 h-6 border-2 border-acento-primario border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={filas} margin={{ top: 5, right: 10, left: 0, bottom: 5 }} barGap={2} barCategoryGap="22%">
                  <CartesianGrid stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="dia"
                    tick={{ fill: 'var(--color-texto-secundario)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--color-texto-secundario)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                    tickFormatter={(valor) => `$${Number(valor).toFixed(0)}`}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelStyle={{ color: 'var(--color-texto-primario)' }}
                    formatter={(valor, nombre) => [`$${Number(valor).toFixed(2)}`, nombre]}
                  />
                  {semanas.map((semana, indice) => (
                    <Bar
                      key={semana.inicio.toISOString()}
                      dataKey={`s${indice}`}
                      name={semana.etiqueta}
                      fill={COLORES_SEMANAS[indice]}
                      radius={[4, 4, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-2 mt-4">
          {semanas.map((semana, indice) => (
            <span key={semana.inicio.toISOString()} className="flex items-center gap-2 text-xs text-texto-secundario">
              <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: COLORES_SEMANAS[indice] }} />
              <span className="truncate">{semana.etiqueta}</span>
              {semana.esActual && (
                <span className="text-[9px] font-bold text-exito bg-exito/10 px-1.5 py-0.5 rounded">Actual</span>
              )}
              <span className="font-cifras font-bold text-texto-primario">${semana.total.toFixed(2)}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Tabla comparativa */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="p-5 md:p-6 pb-3">
          <h3 className="font-titulos font-bold text-lg text-texto-primario">Detalle por día</h3>
          <p className="text-xs text-texto-secundario mt-0.5">Montos cobrados en USD y total semanal.</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left border-collapse">
            <thead>
              <tr className="border-b border-borde-sutil bg-superficie-hover">
                <th className="p-4 font-medium text-xs text-texto-secundario uppercase tracking-wider">Día</th>
                {semanas.map(semana => (
                  <th
                    key={semana.inicio.toISOString()}
                    className={`p-4 font-medium text-xs uppercase tracking-wider text-right ${
                      semana.esActual ? 'text-acento-primario' : 'text-texto-secundario'
                    }`}
                  >
                    <span className="block">{semana.etiqueta}</span>
                    {semana.esActual && (
                      <span className="inline-block mt-1 text-[9px] font-bold text-exito bg-exito/10 px-1.5 py-0.5 rounded">Actual</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-borde-sutil/70">
              {semanas[0]?.dias.map((dia, indiceDia) => (
                <tr key={dia.diaCorto} className="hover:bg-superficie-hover transition-colors">
                  <td className="p-4 text-sm font-medium text-texto-primario">{DIAS_SEMANA_LARGOS[indiceDia]}</td>
                  {semanas.map(semana => {
                    const monto = semana.dias[indiceDia]?.monto ?? 0;
                    return (
                      <td
                        key={semana.inicio.toISOString()}
                        className={`p-4 text-sm font-cifras text-right ${
                          monto === 0 ? 'text-texto-secundario' : 'font-bold text-texto-primario'
                        } ${semana.esActual ? 'bg-acento-primario/5' : ''}`}
                      >
                        ${monto.toFixed(2)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-borde-sutil bg-superficie-hover">
                <td className="p-4 text-sm font-bold text-texto-primario">Total</td>
                {semanas.map(semana => (
                  <td
                    key={semana.inicio.toISOString()}
                    className={`p-4 text-sm font-cifras font-bold text-right ${
                      semana.esActual ? 'text-acento-primario' : 'text-texto-primario'
                    } ${semana.esActual ? 'bg-acento-primario/5' : ''}`}
                  >
                    ${semana.total.toFixed(2)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

    </div>
  );
}
