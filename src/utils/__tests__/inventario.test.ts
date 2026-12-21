import { describe, it, expect } from 'vitest';
import {
  construirMovimientoDesdeVenta,
  construirHistorialMovimientos,
  filtrarMovimientos,
  formatearFechaMovimiento,
  obtenerResumenMovimiento,
  obtenerUnidadesMovimiento,
  resumirMovimientos,
} from '@/utils/inventario';
import { MovimientoHistorial, MovimientoInventario, Venta } from '@/types';

const ventaMulti: Venta = {
  id: 'v1',
  fecha: '2026-12-10T12:00:00.000Z',
  metodoPago: 'Efectivo',
  productoId: 'p1',
  nombreProducto: 'Cargador',
  cantidadVendida: 2,
  precioVentaFinal: 10,
  gananciaNeta: 8,
  items: [
    { productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 2, precioVentaFinal: 10, gananciaNeta: 8 },
    { productoId: 'p2', nombreProducto: 'Cable', cantidadVendida: 1, precioVentaFinal: 5, gananciaNeta: 2 },
  ],
  totalUSD: 25,
  gananciaNetaTotal: 10,
};

const ventaLegacy: Venta = {
  id: 'v2',
  fecha: '2026-12-08T12:00:00.000Z',
  metodoPago: 'Efectivo',
  productoId: 'p1',
  nombreProducto: 'Protector',
  cantidadVendida: 3,
  precioVentaFinal: 8,
  gananciaNeta: 12,
};

const entradaLote: MovimientoInventario = {
  id: 'm1',
  tipo: 'entrada',
  fecha: '2026-12-15T12:00:00.000Z',
  items: [
    { productoId: 'p1', nombreProducto: 'Cargador', sku: 'SKU-1', cantidad: 5 },
    { productoId: 'p2', nombreProducto: 'Cable', sku: 'SKU-2', cantidad: 3 },
  ],
  registradoPor: 'u1',
};

const salidaManual: MovimientoInventario = {
  id: 'm2',
  tipo: 'salida',
  fecha: '2026-12-16T12:00:00.000Z',
  items: [{ productoId: 'p1', nombreProducto: 'Cargador', sku: 'SKU-1', cantidad: 1 }],
  motivo: 'Merma',
};

describe('inventario - construcción del historial', () => {
  it('convierte una venta multi-producto en salida', () => {
    const movimiento = construirMovimientoDesdeVenta(ventaMulti);

    expect(movimiento).toMatchObject({ id: 'v1', tipo: 'salida', origen: 'venta' });
    expect(movimiento.items).toEqual([
      { productoId: 'p1', nombreProducto: 'Cargador', cantidad: 2 },
      { productoId: 'p2', nombreProducto: 'Cable', cantidad: 1 },
    ]);
    expect(movimiento.anulada).toBe(false);
  });

  it('convierte una venta legacy en salida', () => {
    const movimiento = construirMovimientoDesdeVenta(ventaLegacy);

    expect(movimiento.items).toEqual([
      { productoId: 'p1', nombreProducto: 'Protector', cantidad: 3 },
    ]);
  });

  it('conserva la marca de venta anulada', () => {
    const movimiento = construirMovimientoDesdeVenta({ ...ventaMulti, anulada: true });
    expect(movimiento.anulada).toBe(true);
  });

  it('combina entradas, salidas manuales y ventas ordenadas por fecha descendente', () => {
    const historial = construirHistorialMovimientos([entradaLote, salidaManual], [ventaLegacy, ventaMulti]);

    expect(historial.map(m => `${m.origen}-${m.id}`)).toEqual([
      'salida-m2',
      'entrada-m1',
      'venta-v1',
      'venta-v2',
    ]);
  });
});

describe('inventario - resúmenes y filtros', () => {
  it('suma unidades y arma el resumen de productos', () => {
    const movimiento = construirMovimientoDesdeVenta(ventaMulti);
    expect(obtenerUnidadesMovimiento(movimiento)).toBe(3);
    expect(obtenerResumenMovimiento(movimiento)).toBe('Cargador + Cable');
  });

  it('resume lotes con más de dos productos', () => {
    const movimiento: MovimientoHistorial = {
      id: 'm3',
      tipo: 'entrada',
      origen: 'entrada',
      fecha: '2026-12-15T12:00:00.000Z',
      items: [
        { productoId: 'p1', nombreProducto: 'Cargador', cantidad: 1 },
        { productoId: 'p2', nombreProducto: 'Cable', cantidad: 1 },
        { productoId: 'p3', nombreProducto: 'Audífonos', cantidad: 1 },
      ],
    };

    expect(obtenerResumenMovimiento(movimiento)).toBe('Cargador + 2 más');
  });

  it('filtra por nombre, SKU y motivo', () => {
    const historial = construirHistorialMovimientos([entradaLote, salidaManual], [ventaMulti]);

    expect(filtrarMovimientos(historial, 'SKU-2').map(m => m.id)).toEqual(['m1']);
    expect(filtrarMovimientos(historial, 'audífonos')).toHaveLength(0);
    expect(filtrarMovimientos(historial, 'merma').map(m => m.id)).toEqual(['m2']);
    expect(filtrarMovimientos(historial, 'cable').map(m => m.id)).toEqual(['m1', 'v1']);
    expect(filtrarMovimientos(historial, '   ')).toHaveLength(3);
  });

  it('resume registros y unidades', () => {
    const historial = construirHistorialMovimientos([entradaLote, salidaManual], [ventaMulti]);
    expect(resumirMovimientos(historial)).toEqual({ registros: 3, unidades: 12 });
  });

  it('formatea fechas inválidas sin lanzar errores', () => {
    expect(formatearFechaMovimiento(undefined)).toBe('Sin fecha');
    expect(formatearFechaMovimiento('fecha-invalida')).toBe('Sin fecha');
    expect(formatearFechaMovimiento('2026-12-15T12:00:00.000Z')).not.toBe('Sin fecha');
  });
});
