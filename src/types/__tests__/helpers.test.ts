import { describe, it, expect } from 'vitest';
import {
  esVentaMultiProducto,
  obtenerTotalVenta,
  obtenerTotalVentaParaCaja,
  obtenerTotalVentaCobrada,
  obtenerIncrementoVenta,
  obtenerGananciaVenta,
  obtenerGananciaVentaConIncremento,
  obtenerCantidadTotal,
  obtenerResumenProductos,
  esMetodoBs,
  calcularPrecioConIncremento,
  obtenerPagosVenta,
  obtenerEtiquetaPagoVenta,
  obtenerDesglosePagoVenta,
  Venta,
} from '@/types';

const ventaLegacy: Venta = {
  id: 'l1',
  fecha: '2026-08-03T12:00:00',
  metodoPago: 'Efectivo',
  productoId: 'p1',
  nombreProducto: 'Protector',
  cantidadVendida: 2,
  precioVentaFinal: 15,
  gananciaNeta: 10,
};

const ventaMulti: Venta = {
  id: 'm1',
  fecha: '2026-08-03T12:00:00',
  metodoPago: 'Binance',
  items: [
    { productoId: 'p1', nombreProducto: 'Teléfono A', cantidadVendida: 1, precioVentaFinal: 300, gananciaNeta: 50 },
    { productoId: 'p2', nombreProducto: 'Cargador', cantidadVendida: 2, precioVentaFinal: 10, gananciaNeta: 8 },
    { productoId: 'p3', nombreProducto: 'Audífonos', cantidadVendida: 1, precioVentaFinal: 25, gananciaNeta: 12 },
  ],
  totalUSD: 345,
  gananciaNetaTotal: 70,
  productoId: 'p1',
  nombreProducto: 'Teléfono A',
  cantidadVendida: 1,
  precioVentaFinal: 300,
  gananciaNeta: 50,
};

describe('esVentaMultiProducto', () => {
  it('detecta el formato multi-producto', () => {
    expect(esVentaMultiProducto(ventaMulti)).toBe(true);
    expect(esVentaMultiProducto(ventaLegacy)).toBe(false);
  });
});

describe('obtenerTotalVenta', () => {
  it('multiplica precio x cantidad en formato legacy', () => {
    expect(obtenerTotalVenta(ventaLegacy)).toBe(30);
  });

  it('usa totalUSD en formato multi-producto', () => {
    expect(obtenerTotalVenta(ventaMulti)).toBe(345);
  });

  it('recalcula la suma si totalUSD falta en multi-producto', () => {
    const sinTotal = { ...ventaMulti, totalUSD: undefined };
    expect(obtenerTotalVenta(sinTotal)).toBe(345);
  });
});

describe('obtenerGananciaVenta', () => {
  it('devuelve gananciaNeta en formato legacy', () => {
    expect(obtenerGananciaVenta(ventaLegacy)).toBe(10);
  });

  it('usa gananciaNetaTotal en formato multi-producto', () => {
    expect(obtenerGananciaVenta(ventaMulti)).toBe(70);
  });
});

describe('obtenerCantidadTotal', () => {
  it('devuelve la cantidad del formato legacy', () => {
    expect(obtenerCantidadTotal(ventaLegacy)).toBe(2);
  });

  it('suma las cantidades de los items', () => {
    expect(obtenerCantidadTotal(ventaMulti)).toBe(4);
  });
});

describe('obtenerResumenProductos', () => {
  it('devuelve el nombre en formato legacy', () => {
    expect(obtenerResumenProductos(ventaLegacy)).toBe('Protector');
  });

  it('une hasta 2 productos con "+"', () => {
    const dos = { ...ventaMulti, items: ventaMulti.items!.slice(0, 2) };
    expect(obtenerResumenProductos(dos)).toBe('Teléfono A + Cargador');
  });

  it('resume 3+ productos como "X más"', () => {
    expect(obtenerResumenProductos(ventaMulti)).toBe('Teléfono A + 2 más');
  });
});

describe('incremento por pago en Bs', () => {
  it('esMetodoBs identifica únicamente Punto, Pago Móvil y Transferencia', () => {
    expect(esMetodoBs('Punto')).toBe(true);
    expect(esMetodoBs('Pago Móvil')).toBe(true);
    expect(esMetodoBs('Transferencia')).toBe(true);
    expect(esMetodoBs('Efectivo')).toBe(false);
    expect(esMetodoBs('Zelle')).toBe(false);
    expect(esMetodoBs('Binance')).toBe(false);
  });

  it('calcularPrecioConIncremento aplica porcentaje y redondea a 2 decimales', () => {
    expect(calcularPrecioConIncremento(10, 30)).toBe(13);
    expect(calcularPrecioConIncremento(5, 30)).toBe(6.5);
    expect(calcularPrecioConIncremento(10, 0)).toBe(10);
    expect(calcularPrecioConIncremento(10.33, 15)).toBe(11.88);
  });

  it('obtenerTotalVentaParaCaja prioriza totalConIncremento y conserva obtenerTotalVenta como base', () => {
    const ventaConIncremento: Venta = {
      ...ventaMulti,
      metodoPago: 'Punto',
      items: [
        { productoId: 'p1', nombreProducto: 'Producto A', cantidadVendida: 1, precioVentaFinal: 10, gananciaNeta: 4, porcentajeIncremento: 30, precioConIncremento: 13 },
        { productoId: 'p2', nombreProducto: 'Producto B', cantidadVendida: 1, precioVentaFinal: 5, gananciaNeta: 2, porcentajeIncremento: 0 },
      ],
      totalUSD: 15,
      totalConIncremento: 18,
    };
    expect(obtenerTotalVenta(ventaConIncremento)).toBe(15);
    expect(obtenerTotalVentaParaCaja(ventaConIncremento)).toBe(18);

    const sinTotalConIncremento = { ...ventaConIncremento, totalConIncremento: undefined };
    expect(obtenerTotalVentaParaCaja(sinTotalConIncremento)).toBe(18);
  });

  it('obtenerIncrementoVenta y obtenerGananciaVentaConIncremento integran el recargo en Bs', () => {
    const ventaConIncremento: Venta = {
      id: 'bs1',
      fecha: '2026-11-29T12:00:00',
      metodoPago: 'Punto',
      items: [
        { productoId: 'p1', nombreProducto: 'Producto A', cantidadVendida: 1, precioVentaFinal: 10, gananciaNeta: 4, porcentajeIncremento: 30, precioConIncremento: 13 },
        { productoId: 'p2', nombreProducto: 'Producto B', cantidadVendida: 1, precioVentaFinal: 5, gananciaNeta: 2, porcentajeIncremento: 0 },
      ],
      totalUSD: 15,
      totalConIncremento: 18,
      productoId: 'p1',
      nombreProducto: 'Producto A',
      cantidadVendida: 1,
      precioVentaFinal: 10,
      gananciaNeta: 4,
    };

    expect(obtenerTotalVenta(ventaConIncremento)).toBe(15);
    expect(obtenerTotalVentaCobrada(ventaConIncremento)).toBe(18);
    expect(obtenerIncrementoVenta(ventaConIncremento)).toBe(3);
    expect(obtenerGananciaVenta(ventaConIncremento)).toBe(6);
    expect(obtenerGananciaVentaConIncremento(ventaConIncremento)).toBe(9);
  });

  it('devuelve cero de incremento cuando la venta no tiene recargo en Bs', () => {
    expect(obtenerIncrementoVenta(ventaLegacy)).toBe(0);
    expect(obtenerGananciaVentaConIncremento(ventaLegacy)).toBe(obtenerGananciaVenta(ventaLegacy));
  });

  it('calcula el total de una venta con pago dividido usando solo las porciones cobradas', () => {
    const ventaMixta: Venta = {
      ...ventaMulti,
      metodoPago: 'Punto',
      esPagoMixto: true,
      tasaBCV: 40,
      totalUSD: 100,
      pagos: [
        { metodoPago: 'Efectivo', montoUSD: 50, montoConIncremento: 50 },
        { metodoPago: 'Punto', montoUSD: 50, porcentajeIncremento: 10, montoConIncremento: 55, montoBs: 2200 },
      ],
    };

    expect(obtenerTotalVenta(ventaMixta)).toBe(100);
    expect(obtenerTotalVentaCobrada(ventaMixta)).toBe(105);
    expect(obtenerIncrementoVenta(ventaMixta)).toBe(5);
    expect(obtenerEtiquetaPagoVenta(ventaMixta)).toBe('Mixto');
    expect(obtenerPagosVenta(ventaMixta)).toHaveLength(2);
    expect(obtenerDesglosePagoVenta(ventaMixta)).toBe(
      'Efectivo: $50.00 + Punto: $55.00 (+10%)'
    );
  });

  it('normaliza ventas históricas sin desglose como un único pago', () => {
    expect(obtenerEtiquetaPagoVenta(ventaLegacy)).toBe('Efectivo');
    expect(obtenerPagosVenta(ventaLegacy)).toEqual([
      { metodoPago: 'Efectivo', montoUSD: 30, montoConIncremento: 30 },
    ]);
  });
});
