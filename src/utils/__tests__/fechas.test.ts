import { describe, it, expect } from 'vitest';
import {
  getInicioSemana,
  getFinSemana,
  getSemanaAnterior,
  getSemanaSiguiente,
  formatearSemana,
  esSemanaActual,
  getInicioDia,
  getFinDia,
  getDiaAnterior,
  getDiaSiguiente,
  formatearDia,
  esDiaActual,
  getInicioDiaMasAntiguo,
  formatearRangoCorto,
} from '@/utils/fechas';

describe('getInicioSemana', () => {
  it('devuelve el lunes 00:00 para un día cualquiera', () => {
    const inicio = getInicioSemana(new Date('2026-08-05T15:30:00'));
    expect(inicio.getDay()).toBe(1);
    expect(inicio.getHours()).toBe(0);
    expect(inicio.toDateString()).toBe(new Date(2026, 7, 3).toDateString());
  });

  it('devuelve el lunes de la semana para un domingo', () => {
    const inicio = getInicioSemana(new Date('2026-08-09T10:00:00'));
    expect(inicio.toDateString()).toBe(new Date(2026, 7, 3).toDateString());
  });

  it('devuelve la misma fecha si ya es lunes', () => {
    const inicio = getInicioSemana(new Date('2026-08-03T08:00:00'));
    expect(inicio.toDateString()).toBe(new Date(2026, 7, 3).toDateString());
  });
});

describe('getFinSemana', () => {
  it('devuelve el domingo a las 23:59:59.999', () => {
    const fin = getFinSemana(new Date('2026-08-05T00:00:00'));
    expect(fin.getDay()).toBe(0);
    expect(fin.getHours()).toBe(23);
    expect(fin.getMinutes()).toBe(59);
    expect(fin.getMilliseconds()).toBe(999);
    expect(fin.toDateString()).toBe(new Date(2026, 7, 9).toDateString());
  });
});

describe('getSemanaAnterior y getSemanaSiguiente', () => {
  it('getSemanaAnterior devuelve el lunes anterior', () => {
    const anterior = getSemanaAnterior(new Date('2026-08-05T00:00:00'));
    expect(anterior.toDateString()).toBe(new Date(2026, 6, 27).toDateString());
  });

  it('getSemanaSiguiente devuelve el lunes siguiente', () => {
    const siguiente = getSemanaSiguiente(new Date('2026-08-05T00:00:00'));
    expect(siguiente.toDateString()).toBe(new Date(2026, 7, 10).toDateString());
  });
});

describe('formatearSemana', () => {
  it('formatea el rango Lun-Dom en español', () => {
    const texto = formatearSemana(new Date('2026-08-05T00:00:00'));
    expect(texto).toMatch(/Semana del/);
    expect(texto).toContain('al');
  });
});

describe('esSemanaActual', () => {
  it('devuelve true para fechas dentro de la semana actual', () => {
    expect(esSemanaActual(new Date())).toBe(true);
  });

  it('devuelve false para una semana distinta', () => {
    const otra = new Date();
    otra.setDate(otra.getDate() - 14);
    expect(esSemanaActual(otra)).toBe(false);
  });
});

describe('getInicioDia y getFinDia', () => {
  it('getInicioDia devuelve el mismo día a las 00:00', () => {
    const inicio = getInicioDia(new Date('2026-08-05T15:30:45.123'));
    expect(inicio.getHours()).toBe(0);
    expect(inicio.getMinutes()).toBe(0);
    expect(inicio.getMilliseconds()).toBe(0);
    expect(inicio.toDateString()).toBe(new Date(2026, 7, 5).toDateString());
  });

  it('getFinDia devuelve el mismo día a las 23:59:59.999', () => {
    const fin = getFinDia(new Date('2026-08-05T00:00:00'));
    expect(fin.getHours()).toBe(23);
    expect(fin.getMinutes()).toBe(59);
    expect(fin.getMilliseconds()).toBe(999);
    expect(fin.toDateString()).toBe(new Date(2026, 7, 5).toDateString());
  });
});

describe('getDiaAnterior y getDiaSiguiente', () => {
  it('getDiaAnterior devuelve el día anterior a las 00:00', () => {
    const anterior = getDiaAnterior(new Date('2026-08-01T18:00:00'));
    expect(anterior.toDateString()).toBe(new Date(2026, 6, 31).toDateString());
    expect(anterior.getHours()).toBe(0);
  });

  it('getDiaSiguiente devuelve el día siguiente a las 00:00', () => {
    const siguiente = getDiaSiguiente(new Date('2026-08-31T09:00:00'));
    expect(siguiente.toDateString()).toBe(new Date(2026, 8, 1).toDateString());
    expect(siguiente.getHours()).toBe(0);
  });
});

describe('formatearDia', () => {
  it('formatea el día con nombre de la semana en español', () => {
    const texto = formatearDia(new Date('2026-08-05T00:00:00'));
    expect(texto).toMatch(/miércoles/i);
    expect(texto).toContain('2026');
  });
});

describe('esDiaActual', () => {
  it('devuelve true para hoy y false para ayer', () => {
    expect(esDiaActual(new Date())).toBe(true);
    expect(esDiaActual(getDiaAnterior(new Date()))).toBe(false);
  });
});

describe('getInicioDiaMasAntiguo', () => {
  it('devuelve el inicio del día más antiguo válido', () => {
    const resultado = getInicioDiaMasAntiguo([
      '2026-08-05T15:00:00.000Z',
      undefined,
      'fecha-invalida',
      '2026-07-20T03:00:00.000Z',
    ]);
    expect(resultado?.toDateString()).toBe(getInicioDia(new Date('2026-07-20T03:00:00.000Z')).toDateString());
    expect(resultado?.getHours()).toBe(0);
  });

  it('devuelve null si no hay fechas válidas', () => {
    expect(getInicioDiaMasAntiguo([])).toBeNull();
    expect(getInicioDiaMasAntiguo([null, undefined, 'no-es-fecha'])).toBeNull();
  });
});

describe('formatearRangoCorto', () => {
  it('compacta un rango dentro del mismo mes', () => {
    const texto = formatearRangoCorto(new Date(2026, 11, 1), new Date(2026, 11, 7));
    expect(texto).toContain('1–7');
    expect(texto).toMatch(/dic\.?/);
  });

  it('incluye ambos meses cuando el rango cruza de mes', () => {
    const texto = formatearRangoCorto(new Date(2026, 11, 29), new Date(2027, 0, 4));
    expect(texto).toContain('29');
    expect(texto).toContain('4');
    expect(texto).toMatch(/dic\.?/);
    expect(texto).toMatch(/ene\.?/);
  });

  it('incluye los años cuando el rango cruza de año', () => {
    const texto = formatearRangoCorto(new Date(2026, 11, 29), new Date(2027, 0, 4));
    expect(texto).toContain('2026');
    expect(texto).toContain('2027');
  });
});
