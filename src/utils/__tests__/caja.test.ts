import { describe, it, expect } from 'vitest';
import {
  METODOS_PAGO,
  METODO_COLORS,
  nombreMetodo,
  agruparVentasPorMetodo,
  agruparRetirosPorMetodo,
  agruparGastosPorMetodo,
  sumarMontos,
  calcularResumenCaja,
  calcularResumenCajaDiario,
  aplicarSaldosIniciales,
  calcularDiferenciaCierre,
  redondearParaArqueo,
} from '@/utils/caja';
import { Venta, RetiroCaja, GastoOperativo, MetodoPago } from '@/types';

const LUNES = new Date('2026-08-03T00:00:00');
const DOMINGO = new Date('2026-08-09T23:59:59.999');
const FUERA = new Date('2026-08-10T00:00:00');

const ventaLegacy = (id: string, fecha: Date, metodoPago: MetodoPago, total: number, anulada = false): Venta => ({
  id,
  fecha: fecha.toISOString(),
  metodoPago,
  anulada,
  productoId: 'p1',
  nombreProducto: 'Protector',
  cantidadVendida: 1,
  precioVentaFinal: total,
  gananciaNeta: total - 2,
});

const gasto = (id: string, fecha: Date, metodoPago: MetodoPago, monto: number): GastoOperativo => ({
  id,
  descripcion: 'Gasto de prueba',
  monto,
  categoria: 'Servicios',
  metodoPago,
  fecha: fecha.toISOString(),
});

const retiro = (id: string, fecha: Date, metodoPago: MetodoPago, monto: number): RetiroCaja => ({
  id,
  fecha: fecha.toISOString(),
  metodoPago,
  monto,
});

describe('Métodos de pago', () => {
  it('registra los 6 métodos incluyendo Binance', () => {
    expect(METODOS_PAGO.map(m => m.value)).toEqual([
      'Efectivo',
      'Pago Móvil',
      'Transferencia',
      'Binance',
      'Punto',
      'Zelle',
    ]);
  });

  it('define el color de marca dorado para Binance', () => {
    expect(METODO_COLORS.Binance).toBe('#F0B90B');
  });

  it('nombreMetodo devuelve la etiqueta legible', () => {
    expect(nombreMetodo('Binance')).toBe('Binance (USDT)');
    expect(nombreMetodo('Transferencia')).toBe('Transferencia Bancaria');
  });
});

describe('agruparVentasPorMetodo', () => {
  it('agrupa solo ventas no anuladas dentro del rango', () => {
    const ventas = [
      ventaLegacy('v1', LUNES, 'Efectivo', 100),
      ventaLegacy('v2', DOMINGO, 'Binance', 50),
      ventaLegacy('v3', FUERA, 'Efectivo', 999),
      ventaLegacy('v4', LUNES, 'Efectivo', 200, true),
    ];
    const res = agruparVentasPorMetodo(ventas, LUNES, DOMINGO);
    expect(res.Efectivo).toBe(100);
    expect(res.Binance).toBe(50);
  });

  it('ignora ventas anuladas', () => {
    const res = agruparVentasPorMetodo([ventaLegacy('v1', LUNES, 'Efectivo', 300, true)], LUNES, DOMINGO);
    expect(res.Efectivo).toBeUndefined();
  });

  it('redondea a 2 decimales', () => {
    const res = agruparVentasPorMetodo([ventaLegacy('v1', LUNES, 'Efectivo', 10.005)], LUNES, DOMINGO);
    expect(res.Efectivo).toBe(10.01);
  });
});

describe('agruparRetirosPorMetodo', () => {
  it('agrupa retiros del rango por método', () => {
    const retiros = [
      retiro('r1', LUNES, 'Efectivo', 40),
      retiro('r2', DOMINGO, 'Efectivo', 10),
      retiro('r3', FUERA, 'Efectivo', 999),
      retiro('r4', LUNES, 'Binance', 20),
    ];
    const res = agruparRetirosPorMetodo(retiros, LUNES, DOMINGO);
    expect(res.Efectivo).toBe(50);
    expect(res.Binance).toBe(20);
  });
});

describe('sumarMontos', () => {
  it('suma los montos presentes ignorando métodos sin valor', () => {
    expect(sumarMontos({ Efectivo: 100, Binance: 50 })).toBe(150);
  });
});

describe('calcularResumenCaja', () => {
  it('calcula ventas, retiros, gastos y saldo por método (ventas - retiros - gastos)', () => {
    const ventas = [
      ventaLegacy('v1', LUNES, 'Efectivo', 100),
      ventaLegacy('v2', LUNES, 'Binance', 50),
      ventaLegacy('v3', LUNES, 'Efectivo', 200, true),
    ];
    const retiros = [retiro('r1', LUNES, 'Efectivo', 30), retiro('r2', LUNES, 'Binance', 10)];
    const gastos = [gasto('g1', LUNES, 'Efectivo', 20), gasto('g2', LUNES, 'Binance', 5)];

    const res = calcularResumenCaja(ventas, retiros, gastos, LUNES, DOMINGO);

    expect(res.ventas.Efectivo).toBe(100);
    expect(res.ventas.Binance).toBe(50);
    expect(res.retiros.Efectivo).toBe(30);
    expect(res.retiros.Binance).toBe(10);
    expect(res.gastos.Efectivo).toBe(20);
    expect(res.gastos.Binance).toBe(5);
    expect(res.saldo.Efectivo).toBe(50);
    expect(res.saldo.Binance).toBe(35);
    expect(res.saldo.Transferencia).toBe(0);
    expect(res.totalVentas).toBe(150);
    expect(res.totalRetiros).toBe(40);
    expect(res.totalGastos).toBe(25);
    expect(res.totalSaldo).toBe(85);
  });

  it('permite saldo negativo si los retiros y gastos superan las ventas', () => {
    const res = calcularResumenCaja(
      [ventaLegacy('v1', LUNES, 'Efectivo', 10)],
      [retiro('r1', LUNES, 'Efectivo', 25)],
      [gasto('g1', LUNES, 'Efectivo', 10)],
      LUNES,
      DOMINGO
    );
    expect(res.saldo.Efectivo).toBe(-25);
    expect(res.totalSaldo).toBe(-25);
  });

  it('ignora gastos fuera del rango de la semana', () => {
    const res = calcularResumenCaja(
      [ventaLegacy('v1', LUNES, 'Efectivo', 100)],
      [],
      [gasto('g1', FUERA, 'Efectivo', 999)],
      LUNES,
      DOMINGO
    );
    expect(res.saldo.Efectivo).toBe(100);
  });

  it('usa totalUSD para ventas multi-producto', () => {
    const ventaMulti: Venta = {
      id: 'v1',
      fecha: LUNES.toISOString(),
      metodoPago: 'Pago Móvil',
      items: [
        { productoId: 'p1', nombreProducto: 'A', cantidadVendida: 1, precioVentaFinal: 30, gananciaNeta: 10 },
        { productoId: 'p2', nombreProducto: 'B', cantidadVendida: 2, precioVentaFinal: 10, gananciaNeta: 5 },
      ],
      totalUSD: 50,
      gananciaNetaTotal: 15,
      productoId: 'p1',
      nombreProducto: 'A',
      cantidadVendida: 1,
      precioVentaFinal: 30,
      gananciaNeta: 10,
    };
    const res = calcularResumenCaja([ventaMulti], [], [], LUNES, DOMINGO);
    expect(res.ventas['Pago Móvil']).toBe(50);
  });

  it('usa totalConIncremento en caja cuando una venta en Bs tiene incremento', () => {
    const ventaBsIncremento: Venta = {
      id: 'v-bs',
      fecha: LUNES.toISOString(),
      metodoPago: 'Punto',
      items: [
        { productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 1, precioVentaFinal: 10, gananciaNeta: 5, porcentajeIncremento: 30, precioConIncremento: 13 },
      ],
      totalUSD: 10,
      totalConIncremento: 13,
      gananciaNetaTotal: 5,
      productoId: 'p1',
      nombreProducto: 'Cargador',
      cantidadVendida: 1,
      precioVentaFinal: 10,
      gananciaNeta: 5,
    };
    const res = calcularResumenCaja([ventaBsIncremento], [], [], LUNES, DOMINGO);
    expect(res.ventas.Punto).toBe(13);
    expect(res.saldo.Punto).toBe(13);
  });

  it('distribuye una venta con pago dividido entre sus métodos', () => {
    const ventaMixta: Venta = {
      id: 'v-mixta',
      fecha: LUNES.toISOString(),
      metodoPago: 'Punto',
      esPagoMixto: true,
      tasaBCV: 40,
      items: [
        { productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 1, precioVentaFinal: 100, gananciaNeta: 20 },
      ],
      totalUSD: 100,
      totalConIncremento: 105,
      gananciaNetaTotal: 20,
      pagos: [
        { metodoPago: 'Efectivo', montoUSD: 50, montoConIncremento: 50 },
        { metodoPago: 'Punto', montoUSD: 50, porcentajeIncremento: 10, montoConIncremento: 55, montoBs: 2200 },
      ],
      productoId: 'p1',
      nombreProducto: 'Cargador',
      cantidadVendida: 1,
      precioVentaFinal: 100,
      gananciaNeta: 20,
    };

    const res = calcularResumenCaja([ventaMixta], [], [], LUNES, DOMINGO);

    expect(res.ventas.Efectivo).toBe(50);
    expect(res.ventas.Punto).toBe(55);
    expect(res.totalVentas).toBe(105);
  });
});

describe('calcularResumenCajaDiario', () => {
  const DIA = new Date('2026-08-05T00:00:00');
  const FIN_DIA = new Date('2026-08-05T23:59:59.999');
  const OTRO_DIA = new Date('2026-08-06T00:00:00');

  it('suma solo las ventas del día y deja el saldo igual a las ventas', () => {
    const ventas = [
      ventaLegacy('v1', new Date('2026-08-05T09:00:00'), 'Efectivo', 100),
      ventaLegacy('v2', new Date('2026-08-05T18:30:00'), 'Binance', 50),
      ventaLegacy('v3', OTRO_DIA, 'Efectivo', 999),
      ventaLegacy('v4', new Date('2026-08-05T12:00:00'), 'Efectivo', 200, true),
    ];

    const res = calcularResumenCajaDiario(ventas, DIA, FIN_DIA);

    expect(res.ventas.Efectivo).toBe(100);
    expect(res.ventas.Binance).toBe(50);
    expect(res.saldo.Efectivo).toBe(100);
    expect(res.saldo.Binance).toBe(50);
    expect(res.saldo.Punto).toBe(0);
    expect(res.totalVentas).toBe(150);
    expect(res.totalSaldo).toBe(150);
  });

  it('no descuenta retiros ni gastos y no aplica saldos iniciales', () => {
    const res = calcularResumenCajaDiario(
      [ventaLegacy('v1', new Date('2026-08-05T10:00:00'), 'Efectivo', 80)],
      DIA,
      FIN_DIA
    );

    expect(res.retiros).toEqual({});
    expect(res.gastos).toEqual({});
    expect(res.totalRetiros).toBe(0);
    expect(res.totalGastos).toBe(0);
    expect(res.totalSaldo).toBe(80);
  });

  it('devuelve saldo en cero cuando no hay ventas ese día', () => {
    const res = calcularResumenCajaDiario(
      [ventaLegacy('v1', OTRO_DIA, 'Efectivo', 500)],
      DIA,
      FIN_DIA
    );

    expect(res.totalVentas).toBe(0);
    expect(res.totalSaldo).toBe(0);
    expect(res.saldo.Efectivo).toBe(0);
  });

  it('reparte una venta mixta entre sus métodos', () => {
    const ventaMixta: Venta = {
      id: 'v-mixta',
      fecha: new Date('2026-08-05T16:00:00').toISOString(),
      metodoPago: 'Punto',
      esPagoMixto: true,
      tasaBCV: 40,
      items: [
        { productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 1, precioVentaFinal: 100, gananciaNeta: 20 },
      ],
      totalUSD: 100,
      totalConIncremento: 105,
      gananciaNetaTotal: 20,
      pagos: [
        { metodoPago: 'Efectivo', montoUSD: 50, montoConIncremento: 50 },
        { metodoPago: 'Punto', montoUSD: 50, porcentajeIncremento: 10, montoConIncremento: 55, montoBs: 2200 },
      ],
      productoId: 'p1',
      nombreProducto: 'Cargador',
      cantidadVendida: 1,
      precioVentaFinal: 100,
      gananciaNeta: 20,
    };

    const res = calcularResumenCajaDiario([ventaMixta], DIA, FIN_DIA);

    expect(res.ventas.Efectivo).toBe(50);
    expect(res.ventas.Punto).toBe(55);
    expect(res.totalSaldo).toBe(105);
  });
});

describe('aplicarSaldosIniciales', () => {
  it('suma los saldos iniciales por método al saldo y al total', () => {
    const resumen = calcularResumenCaja(
      [ventaLegacy('v1', LUNES, 'Efectivo', 100)],
      [retiro('r1', LUNES, 'Efectivo', 20)],
      [],
      LUNES,
      DOMINGO
    );

    const res = aplicarSaldosIniciales(resumen, { Efectivo: 50, Binance: 30 });

    expect(res.saldo.Efectivo).toBe(130);
    expect(res.saldo.Binance).toBe(30);
    expect(res.saldo.Punto).toBe(0);
    expect(res.totalSaldo).toBe(160);
    expect(res.totalVentas).toBe(resumen.totalVentas);
    expect(res.totalRetiros).toBe(resumen.totalRetiros);
  });

  it('no modifica el resumen original', () => {
    const resumen = calcularResumenCaja(
      [ventaLegacy('v1', LUNES, 'Efectivo', 100)],
      [],
      [],
      LUNES,
      DOMINGO
    );

    aplicarSaldosIniciales(resumen, { Efectivo: 25 });

    expect(resumen.saldo.Efectivo).toBe(100);
    expect(resumen.totalSaldo).toBe(100);
  });
});

describe('agruparGastosPorMetodo', () => {
  it('agrupa gastos del rango por método', () => {
    const gastos = [
      gasto('g1', LUNES, 'Efectivo', 20),
      gasto('g2', DOMINGO, 'Efectivo', 15),
      gasto('g3', FUERA, 'Efectivo', 999),
      gasto('g4', LUNES, 'Binance', 8),
    ];
    const res = agruparGastosPorMetodo(gastos, LUNES, DOMINGO);
    expect(res.Efectivo).toBe(35);
    expect(res.Binance).toBe(8);
  });
});

describe('calcularDiferenciaCierre', () => {
  it('calcula arqueoReal - saldoEsperado (negativo = faltante)', () => {
    const esperado = { Efectivo: 100, Binance: 50 };
    const real = { Efectivo: 95, Binance: 60 };
    const dif = calcularDiferenciaCierre(esperado, real);
    expect(dif.Efectivo).toBe(-5);
    expect(dif.Binance).toBe(10);
  });

  it('redondea la diferencia a 2 decimales', () => {
    const dif = calcularDiferenciaCierre({ Efectivo: 100 }, { Efectivo: 100.015 });
    expect(dif.Efectivo).toBe(0.02);
  });
});

describe('redondearParaArqueo', () => {
  it('redondea a 2 decimales', () => {
    expect(redondearParaArqueo(10.555)).toBe(10.56);
    expect(redondearParaArqueo(10)).toBe(10);
  });
});
