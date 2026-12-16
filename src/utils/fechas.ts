export function getInicioDia(fecha: Date): Date {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function getFinDia(fecha: Date): Date {
  const fin = getInicioDia(fecha);
  fin.setHours(23, 59, 59, 999);
  return fin;
}

export function getDiaAnterior(fecha: Date): Date {
  const d = getInicioDia(fecha);
  d.setDate(d.getDate() - 1);
  return d;
}

export function getDiaSiguiente(fecha: Date): Date {
  const d = getInicioDia(fecha);
  d.setDate(d.getDate() + 1);
  return d;
}

export function formatearDia(fecha: Date): string {
  return new Date(fecha).toLocaleDateString('es-VE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function esDiaActual(fecha: Date): boolean {
  return getInicioDia(new Date()).getTime() === getInicioDia(fecha).getTime();
}

export function getInicioDiaMasAntiguo(fechas: (string | undefined | null)[]): Date | null {
  const timestamps = fechas
    .filter((f): f is string => typeof f === 'string' && !Number.isNaN(new Date(f).getTime()))
    .map(f => new Date(f).getTime());
  if (timestamps.length === 0) return null;
  return getInicioDia(new Date(Math.min(...timestamps)));
}

export function getInicioSemana(fecha: Date): Date {
  const d = new Date(fecha);
  const dia = d.getDay();
  const diff = dia === 0 ? -6 : 1 - dia;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function getFinSemana(fecha: Date): Date {
  const inicio = getInicioSemana(fecha);
  const fin = new Date(inicio);
  fin.setDate(fin.getDate() + 6);
  fin.setHours(23, 59, 59, 999);
  return fin;
}

export function getSemanaAnterior(fecha: Date): Date {
  const inicio = getInicioSemana(fecha);
  inicio.setDate(inicio.getDate() - 7);
  return inicio;
}

export function getSemanaSiguiente(fecha: Date): Date {
  const inicio = getInicioSemana(fecha);
  inicio.setDate(inicio.getDate() + 7);
  return inicio;
}

export function formatearSemana(fecha: Date): string {
  const inicio = getInicioSemana(fecha);
  const fin = getFinSemana(fecha);
  const opciones: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  const locale = 'es-VE';

  const iniStr = inicio.toLocaleDateString(locale, opciones);
  const finStr = fin.toLocaleDateString(locale, opciones);

  return `Semana del ${iniStr} al ${finStr}`;
}

export function formatearRangoCorto(inicio: Date, fin: Date): string {
  const locale = 'es-VE';
  const mismoMes = inicio.getMonth() === fin.getMonth() && inicio.getFullYear() === fin.getFullYear();
  const mesFin = fin.toLocaleDateString(locale, { month: 'short' });

  if (mismoMes) {
    return `${inicio.getDate()}–${fin.getDate()} ${mesFin}`;
  }

  const mesInicio = inicio.toLocaleDateString(locale, { month: 'short' });
  if (inicio.getFullYear() === fin.getFullYear()) {
    return `${inicio.getDate()} ${mesInicio} – ${fin.getDate()} ${mesFin}`;
  }

  return `${inicio.getDate()} ${mesInicio} ${inicio.getFullYear()} – ${fin.getDate()} ${mesFin} ${fin.getFullYear()}`;
}

export function esSemanaActual(fecha: Date): boolean {
  const ahora = new Date();
  const inicioActual = getInicioSemana(ahora);
  const inicioFecha = getInicioSemana(fecha);
  return inicioActual.getTime() === inicioFecha.getTime();
}

export function getInicioSemanaMasAntigua(fechas: (string | undefined | null)[]): Date | null {
  const timestamps = fechas
    .filter((f): f is string => typeof f === 'string' && !Number.isNaN(new Date(f).getTime()))
    .map(f => new Date(f).getTime());
  if (timestamps.length === 0) return null;
  return getInicioSemana(new Date(Math.min(...timestamps)));
}

export function esMismaSemana(a: Date, b: Date): boolean {
  return getInicioSemana(a).getTime() === getInicioSemana(b).getTime();
}
