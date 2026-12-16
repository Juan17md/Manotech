import { describe, it, expect } from 'vitest';
import { agruparVentasPorDia, calcularComparativaSemanal } from '@/utils/estadisticas';
import { getInicioSemana } from '@/utils/fechas';
import { MetodoPago, Venta } from '@/types';

const venta = (
  id: string,
  fecha: Date,
  total: number,
  opciones: { anulada?: boolean; totalConIncremento?: number } = {}
): Venta => ({
  id,
  fecha: fecha.toISOString(),
  metodoPago: 'Efectivo' as MetodoPago,
  anulada: opciones.anulada ?? false,
  productoId: 'p1',
  nombreProducto: 'Protector',
  cantidadVendida: 1,
  precioVentaFinal: total,
  gananciaNeta: total - 2,
  ...(opciones.totalConIncremento != null ? { totalConIncremento: opciones.totalConIncremento } : {}),
});

// Lunes 10 de agosto de 2026. La ventana de 4 semanas va del 20 jul al 16 ago.
const SEMANA_FINAL = new Date(2026, 7, 10);

describe('calcularComparativaSemanal', () => {
  it('devuelve 4 semanas en orden cronológico, de lunes a domingo', () => {
    const semanas = calcularComparativaSemanal([], SEMANA_FINAL, 4);

    expect(semanas).toHaveLength(4);
    expect(semanas[0].inicio.toDateString()).toBe(new Date(2026, 6, 20).toDateString());
    expect(semanas[3].inicio.toDateString()).toBe(new Date(2026, 7, 10).toDateString());
    semanas.forEach(semana => {
      expect(semana.dias).toHaveLength(7);
      expect(semana.dias[0].diaCorto).toBe('Lun');
      expect(semana.dias[6].diaCorto).toBe('Dom');
      expect(semana.etiquetaLarga).toMatch(/Semana del/);
    });
  });

  it('suma el monto cobrado de cada día dentro de su semana', () => {
    const ventas = [
      venta('v1', new Date(2026, 7, 5, 10, 0), 100),
      venta('v2', new Date(2026, 7, 5, 18, 0), 50),
      venta('v3', new Date(2026, 7, 5, 12, 0), 999, { anulada: true }),
      venta('v4', new Date(2026, 7, 6, 9, 0), 25),
      venta('v5', new Date(2026, 6, 19, 9, 0), 500),
      venta('v6', new Date(2026, 7, 11, 9, 0), 40),
    ];

    const semanas = calcularComparativaSemanal(ventas, SEMANA_FINAL, 4);
    const semanaDel3 = semanas[2];
    const semanaDel10 = semanas[3];

    expect(semanaDel3.inicio.toDateString()).toBe(new Date(2026, 7, 3).toDateString());
    expect(semanaDel3.dias[2].monto).toBe(150);
    expect(semanaDel3.dias[3].monto).toBe(25);
    expect(semanaDel3.total).toBe(175);
    expect(semanaDel10.dias[1].monto).toBe(40);
    expect(semanaDel10.total).toBe(40);
    expect(semanas[0].total).toBe(0);
    expect(semanas[1].total).toBe(0);
  });

  it('usa el total cobrado con incremento cuando la venta lo tiene', () => {
    const ventas = [venta('v1', new Date(2026, 7, 5, 10, 0), 100, { totalConIncremento: 115 })];
    const semanas = calcularComparativaSemanal(ventas, SEMANA_FINAL, 4);

    expect(semanas[2].dias[2].monto).toBe(115);
    expect(semanas[2].total).toBe(115);
  });

  it('marca como actual únicamente la semana en curso', () => {
    const semanas = calcularComparativaSemanal([], getInicioSemana(new Date()), 4);

    expect(semanas[3].esActual).toBe(true);
    expect(semanas.slice(0, 3).every(semana => !semana.esActual)).toBe(true);
  });

  it('redondea los montos diarios a dos decimales', () => {
    const ventas = [
      venta('v1', new Date(2026, 7, 5, 10, 0), 10.005),
      venta('v2', new Date(2026, 7, 5, 11, 0), 0.005),
    ];
    const semanas = calcularComparativaSemanal(ventas, SEMANA_FINAL, 4);

    expect(semanas[2].dias[2].monto).toBe(10.01);
  });
});

describe('agruparVentasPorDia', () => {
  it('ignora ventas anuladas y fechas inválidas', () => {
    const ventas = [
      venta('v1', new Date(2026, 7, 5, 10, 0), 100),
      venta('v2', new Date(2026, 7, 5, 11, 0), 25, { anulada: true }),
      { ...venta('v3', new Date(2026, 7, 5, 12, 0), 50), fecha: 'fecha-invalida' },
    ];

    const agrupado = agruparVentasPorDia(ventas);

    expect(agrupado.size).toBe(1);
    expect(agrupado.get('2026-7-5')).toBe(100);
  });
});
