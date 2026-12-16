import { Venta, obtenerTotalVentaCobrada } from '@/types';
import { formatearRangoCorto, formatearSemana, getFinSemana, getInicioSemana } from '@/utils/fechas';

export const DIAS_SEMANA_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export const DIAS_SEMANA_LARGOS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export interface DiaComparado {
  fecha: Date;
  diaCorto: string;
  diaLargo: string;
  monto: number;
}

export interface SemanaComparada {
  inicio: Date;
  fin: Date;
  etiqueta: string;
  etiquetaLarga: string;
  esActual: boolean;
  total: number;
  dias: DiaComparado[];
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
 * Construye la comparativa de ventas diarias de las últimas `cantidadSemanas`
 * semanas, terminando en la semana de `semanaFinal`. Devuelve las semanas de la
 * más antigua a la más reciente, cada una con sus siete días (lunes a domingo).
 */
export function calcularComparativaSemanal(
  ventas: Venta[],
  semanaFinal: Date,
  cantidadSemanas = 4
): SemanaComparada[] {
  const totalSemanas = Math.max(1, Math.floor(cantidadSemanas));
  const fin = getInicioSemana(semanaFinal);
  const ventasPorDia = agruparVentasPorDia(ventas);
  const inicioSemanaActual = getInicioSemana(new Date());

  return Array.from({ length: totalSemanas }, (_, indice) => {
    const inicio = sumarDias(fin, -(totalSemanas - 1 - indice) * 7);

    const dias: DiaComparado[] = DIAS_SEMANA_CORTOS.map((diaCorto, diaIndice) => {
      const fecha = sumarDias(inicio, diaIndice);
      return {
        fecha,
        diaCorto,
        diaLargo: DIAS_SEMANA_LARGOS[diaIndice],
        monto: redondear(ventasPorDia.get(claveDia(fecha)) ?? 0),
      };
    });

    return {
      inicio,
      fin: getFinSemana(inicio),
      etiqueta: formatearRangoCorto(inicio, getFinSemana(inicio)),
      etiquetaLarga: formatearSemana(inicio),
      esActual: inicio.getTime() === inicioSemanaActual.getTime(),
      total: redondear(dias.reduce((acc, dia) => acc + dia.monto, 0)),
      dias,
    };
  });
}
