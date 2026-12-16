import { Venta, obtenerTotalVentaCobrada } from '@/types';
import { formatearRangoCorto, formatearSemana, getFinSemana, getInicioSemana } from '@/utils/fechas';

export const DIAS_SEMANA_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export const DIAS_SEMANA_LARGOS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export interface DiaSemana {
  fecha: Date;
  diaCorto: string;
  diaLargo: string;
  monto: number;
}

export interface SemanaVentas {
  inicio: Date;
  fin: Date;
  etiqueta: string;
  etiquetaLarga: string;
  esActual: boolean;
  total: number;
  dias: DiaSemana[];
}

const redondear = (valor: number): number => Math.round(valor * 100) / 100;

const claveDia = (fecha: Date): string =>
  `${fecha.getFullYear()}-${fecha.getMonth()}-${fecha.getDate()}`;

const sumarDias = (fecha: Date, dias: number): Date => {
  const d = new Date(fecha);
  d.setDate(d.getDate() + dias);
  return d;
};

/**
 * Agrupa las ventas no anuladas por día local, usando el total cobrado en USD
 * (incluye el incremento de las porciones en Bs). La clave es año-mes-día.
 */
export function agruparVentasPorDia(ventas: Venta[]): Map<string, number> {
  const agrupado = new Map<string, number>();

  ventas.forEach(venta => {
    if (venta.anulada) return;
    const fecha = new Date(venta.fecha);
    if (Number.isNaN(fecha.getTime())) return;

    const clave = claveDia(fecha);
    agrupado.set(clave, (agrupado.get(clave) ?? 0) + obtenerTotalVentaCobrada(venta));
  });

  return agrupado;
}

/**
 * Devuelve las ventas diarias (lunes a domingo) de la semana seleccionada,
 * con el monto cobrado por día y el total semanal.
 */
export function calcularSemanaVentasDiarias(ventas: Venta[], semanaSeleccionada: Date): SemanaVentas {
  const inicio = getInicioSemana(semanaSeleccionada);
  const fin = getFinSemana(inicio);
  const ventasPorDia = agruparVentasPorDia(ventas);
  const inicioSemanaActual = getInicioSemana(new Date());

  const dias: DiaSemana[] = DIAS_SEMANA_CORTOS.map((diaCorto, indice) => {
    const fecha = sumarDias(inicio, indice);
    return {
      fecha,
      diaCorto,
      diaLargo: DIAS_SEMANA_LARGOS[indice],
      monto: redondear(ventasPorDia.get(claveDia(fecha)) ?? 0),
    };
  });

  return {
    inicio,
    fin,
    etiqueta: formatearRangoCorto(inicio, fin),
    etiquetaLarga: formatearSemana(inicio),
    esActual: inicio.getTime() === inicioSemanaActual.getTime(),
    total: redondear(dias.reduce((acc, dia) => acc + dia.monto, 0)),
    dias,
  };
}
