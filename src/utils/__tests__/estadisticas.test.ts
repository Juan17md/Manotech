import { describe, it, expect } from 'vitest';
import { agruparVentasPorDia, calcularSemanaVentasDiarias } from '@/utils/estadisticas';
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

// Semana del lunes 3 al domingo 9 de agosto de 2026.
const SEMANA = new Date(2026, 7, 3);

describe('calcularSemanaVentasDiarias', () => {
  it('devuelve los 7 días de la semana, de lunes a domingo', () => {
    const semana = calcularSemanaVentasDiarias([], SEMANA);

    expect(semana.inicio.toDateString()).toBe(new Date(2026, 7, 3).toDateString());
    expect(semana.fin.getDay()).toBe(0);
    expect(semana.dias).toHaveLength(7);
    expect(semana.dias.map(dia => dia.diaCorto)).toEqual(['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']);
    expect(semana.etiquetaLarga).toMatch(/Semana del/);
  });

  it('suma el monto cobrado de cada día de la semana', () => {
    const ventas = [
      venta('v1', new Date(2026, 7, 5, 10, 0), 100),
      venta('v2', new Date(2026, 7, 5, 18, 0), 50),
      venta('v3', new Date(2026, 7, 5, 12, 0), 999, { anulada: true }),
      venta('v4', new Date(2026, 7, 6, 9, 0), 25),
      venta('v5', new Date(2026, 7, 10, 9, 0), 500),
    ];

    const semana = calcularSemanaVentasDiarias(ventas, SEMANA);

    expect(semana.dias[2].monto).toBe(150);
    expect(semana.dias[3].monto).toBe(25);
    expect(semana.dias[0].monto).toBe(0);
    expect(semana.total).toBe(175);
  });

  it('usa el total cobrado con incremento cuando la venta lo tiene', () => {
    const ventas = [venta('v1', new Date(2026, 7, 5, 10, 0), 100, { totalConIncremento: 115 })];
    const semana = calcularSemanaVentasDiarias(ventas, SEMANA);

    expect(semana.dias[2].monto).toBe(115);
    expect(semana.total).toBe(115);
  });

  it('marca la semana como actual solo cuando corresponde', () => {
    expect(calcularSemanaVentasDiarias([], getInicioSemana(new Date())).esActual).toBe(true);
    expect(calcularSemanaVentasDiarias([], new Date(2020, 0, 6)).esActual).toBe(false);
  });

  it('redondea los montos diarios a dos decimales', () => {
    const ventas = [
      venta('v1', new Date(2026, 7, 5, 10, 0), 10.005),
      venta('v2', new Date(2026, 7, 5, 11, 0), 0.005),
    ];
    const semana = calcularSemanaVentasDiarias(ventas, SEMANA);

    expect(semana.dias[2].monto).toBe(10.01);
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
