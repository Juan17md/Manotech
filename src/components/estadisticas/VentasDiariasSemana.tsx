'use client';

import { useMemo, useSyncExternalStore } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { useTheme } from '@/components/providers/ThemeProvider';
import { esDiaActual } from '@/utils/fechas';
import { SemanaVentas } from '@/utils/estadisticas';

interface Props {
  semana: SemanaVentas;
}

export default function VentasDiariasSemana({ semana }: Props) {
  const { theme } = useTheme();
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const filas = useMemo(
    () => semana.dias.map(dia => ({ dia: dia.diaCorto, total: dia.monto })),
    [semana]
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

      {/* Gráfica de la semana */}
      <div className="glass-panel p-5 md:p-6 rounded-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h3 className="font-titulos font-bold text-lg text-texto-primario">Ventas diarias</h3>
            <p className="text-xs text-texto-secundario mt-0.5">
              {semana.etiquetaLarga} · montos en USD cobrados.
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wide text-texto-secundario">Total de la semana</p>
            <p className="font-cifras font-bold text-lg text-texto-primario">${semana.total.toFixed(2)}</p>
          </div>
        </div>

        <div className="h-72 w-full">
          {!isMounted ? (
            <div className="flex items-center justify-center h-full">
              <div className="w-6 h-6 border-2 border-acento-primario border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={filas} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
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
                  formatter={(valor) => [`$${Number(valor).toFixed(2)}`, 'Ventas']}
                />
                <Bar dataKey="total" fill="var(--color-acento-primario)" radius={[6, 6, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Detalle por día */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="p-5 md:p-6 pb-3">
          <h3 className="font-titulos font-bold text-lg text-texto-primario">Detalle por día</h3>
          <p className="text-xs text-texto-secundario mt-0.5">Monto cobrado en USD de cada día.</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-borde-sutil bg-superficie-hover">
                <th className="p-4 font-medium text-xs text-texto-secundario uppercase tracking-wider">Día</th>
                <th className="p-4 font-medium text-xs text-texto-secundario uppercase tracking-wider text-right">Monto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde-sutil/70">
              {semana.dias.map(dia => {
                const esHoy = esDiaActual(dia.fecha);
                return (
                  <tr key={dia.diaCorto} className="hover:bg-superficie-hover transition-colors">
                    <td className="p-4">
                      <span className="flex items-center gap-2 text-sm font-medium text-texto-primario">
                        {dia.diaLargo}
                        <span className="text-[11px] text-texto-secundario">
                          {dia.fecha.toLocaleDateString('es-VE', { day: 'numeric', month: 'short' })}
                        </span>
                        {esHoy && (
                          <span className="text-[9px] font-bold text-exito bg-exito/10 px-1.5 py-0.5 rounded">Hoy</span>
                        )}
                      </span>
                    </td>
                    <td className={`p-4 text-sm font-cifras text-right ${
                      dia.monto === 0 ? 'text-texto-secundario' : 'font-bold text-texto-primario'
                    }`}>
                      ${dia.monto.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-borde-sutil bg-superficie-hover">
                <td className="p-4 text-sm font-bold text-texto-primario">Total</td>
                <td className="p-4 text-sm font-cifras font-bold text-right text-acento-primario">
                  ${semana.total.toFixed(2)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

    </div>
  );
}
