import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { TiendaProvider, useTienda } from '@/context/TiendaContext';
import { TiendaState } from '@/context/TiendaContext';

interface RefSimulada {
  tipo?: string;
  __nombre?: string;
  coleccion?: string;
  id?: string;
}

interface SnapSimulada {
  exists?: () => boolean;
  data?: () => Record<string, unknown>;
  docs?: { id: string; data: () => Record<string, unknown> }[];
}

interface TransaccionSimulada {
  get: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
}

const mocks = vi.hoisted(() => {
  const crearSnapshot = (docs: { id: string; data: Record<string, unknown> }[]): SnapSimulada => ({
    docs: docs.map(d => ({ id: d.id, data: () => d.data })),
  });

  const onSnapshot = vi.fn((ref: unknown, cb: (snap: SnapSimulada) => void) => {
    const r = ref as RefSimulada;
    if (r?.tipo === 'doc') {
      cb({ exists: () => true, data: () => ({ rol: 'operador', bloqueado: false, primerInicio: false }) });
    } else if (r?.__nombre === 'retiros') {
      cb(crearSnapshot([{ id: 'r1', data: { metodoPago: 'Efectivo', monto: 20, concepto: 'Pago proveedor', fecha: '2026-08-03T10:00:00' } }]));
    } else if (r?.__nombre === 'cierres') {
      cb(crearSnapshot([{ id: '2026-08-03T00:00:00.000Z', data: { semanaInicio: '2026-08-03T00:00:00.000Z', totalEsperado: 100 } }]));
    } else {
      cb(crearSnapshot([]));
    }
    return vi.fn();
  });

  return {
    addDoc: vi.fn(),
    setDoc: vi.fn(),
    deleteDoc: vi.fn(),
    updateDoc: vi.fn(),
    runTransaction: vi.fn(),
    onSnapshot,
    collection: vi.fn((_db: unknown, nombre: string): RefSimulada => ({ __nombre: nombre })),
    query: vi.fn((ref: unknown) => ref),
    orderBy: vi.fn(),
    doc: vi.fn((ref: unknown, coleccion?: string, id?: string): RefSimulada => {
      if (typeof ref === 'string') return { tipo: 'doc', coleccion: ref, id };
      const r = ref as RefSimulada;
      return { tipo: 'doc', coleccion: r?.__nombre ?? coleccion, id };
    }),
    getAuth: vi.fn(() => ({})),
    getIdToken: vi.fn(async () => 'token-falso'),
    onAuthStateChanged: vi.fn((_auth: unknown, cb: (u: unknown) => void) => {
      cb({ uid: 'u1' });
      return vi.fn();
    }),
  };
});

vi.mock('firebase/firestore', () => ({
  collection: mocks.collection,
  onSnapshot: mocks.onSnapshot,
  addDoc: mocks.addDoc,
  updateDoc: mocks.updateDoc,
  deleteDoc: mocks.deleteDoc,
  doc: mocks.doc,
  query: mocks.query,
  orderBy: mocks.orderBy,
  runTransaction: mocks.runTransaction,
  setDoc: mocks.setDoc,
}));

vi.mock('firebase/auth', () => ({
  getAuth: mocks.getAuth,
  onAuthStateChanged: mocks.onAuthStateChanged,
  getIdToken: mocks.getIdToken,
}));

vi.mock('@/services/firebase', () => ({
  db: {},
  app: {},
}));

const captura: { tienda: TiendaState | null } = { tienda: null };

function Captura() {
  const tienda = useTienda();
  useEffect(() => {
    captura.tienda = tienda;
  }, [tienda]);
  return null;
}

const renderProvider = () => render(<TiendaProvider><Captura /></TiendaProvider>);

const obtenerTienda = async (): Promise<TiendaState> => {
  renderProvider();
  await waitFor(() => {
    expect(captura.tienda).not.toBeNull();
  });
  return captura.tienda as TiendaState;
};

describe('TiendaContext - Módulo de Caja', () => {
  beforeEach(() => {
    mocks.addDoc.mockReset();
    mocks.setDoc.mockReset();
    mocks.deleteDoc.mockReset();
    mocks.runTransaction.mockReset();
  });

  it('carga retiros y cierres en tiempo real desde Firestore', async () => {
    const tienda = await obtenerTienda();
    await waitFor(() => {
      expect(tienda.retiros).toHaveLength(1);
      expect(tienda.cierres).toHaveLength(1);
    });
    expect(tienda.retiros[0]).toMatchObject({ id: 'r1', metodoPago: 'Efectivo', monto: 20 });
    expect(tienda.cierres[0].id).toBe('2026-08-03T00:00:00.000Z');
    expect(mocks.onSnapshot).toHaveBeenCalled();
  });

  it('registrarRetiro crea el documento con fecha actual y datos del retiro', async () => {
    const tienda = await obtenerTienda();

    await tienda.registrarRetiro({ metodoPago: 'Binance', monto: 45, concepto: 'Pago a proveedor', registradoPor: 'u1', registradoPorEmail: 'juan@manotech.com' });

    expect(mocks.addDoc).toHaveBeenCalledTimes(1);
    const [ref, datos] = mocks.addDoc.mock.calls[0];
    expect(ref.__nombre).toBe('retiros');
    expect(datos).toMatchObject({ metodoPago: 'Binance', monto: 45, concepto: 'Pago a proveedor' });
    expect(typeof datos.fecha).toBe('string');
    expect(new Date(datos.fecha).getTime()).not.toBeNaN();
  });

  it('eliminarRetiro borra el documento por id', async () => {
    const tienda = await obtenerTienda();

    await tienda.eliminarRetiro('r1');

    expect(mocks.deleteDoc).toHaveBeenCalledTimes(1);
    const [ref] = mocks.deleteDoc.mock.calls[0];
    expect(ref).toMatchObject({ tipo: 'doc', coleccion: 'retiros', id: 'r1' });
  });

  it('guardarCierre usa setDoc con id = semanaInicio (idempotente)', async () => {
    const tienda = await obtenerTienda();

    const cierre = {
      semanaInicio: '2026-08-03T00:00:00.000Z',
      semanaFin: '2026-08-09T23:59:59.999Z',
      montosVentas: { Efectivo: 100 },
      montosRetiros: { Efectivo: 30 },
      saldoEsperado: { Efectivo: 70 },
      arqueoReal: { Efectivo: 70 },
      diferencia: { Efectivo: 0 },
      totalVentas: 100,
      totalRetiros: 30,
      totalEsperado: 70,
      totalArqueo: 70,
      totalDiferencia: 0,
      registradoPor: 'u1',
      registradoPorEmail: 'juan@manotech.com',
      fechaCierre: '2026-08-09T20:00:00.000Z',
      observaciones: 'Cierre correcto',
    };
    await tienda.guardarCierre(cierre);

    expect(mocks.setDoc).toHaveBeenCalledTimes(1);
    const [ref, datos] = mocks.setDoc.mock.calls[0];
    expect(ref).toMatchObject({ tipo: 'doc', coleccion: 'cierres', id: '2026-08-03T00:00:00.000Z' });
    expect(datos).toEqual(cierre);
  });

  it('guardarSaldosIniciales persiste el mapa en config/saldos_iniciales', async () => {
    const tienda = await obtenerTienda();

    await tienda.guardarSaldosIniciales({ Efectivo: 100, Binance: 50 });

    expect(mocks.setDoc).toHaveBeenCalledTimes(1);
    const [ref, datos] = mocks.setDoc.mock.calls[0];
    expect(ref).toMatchObject({ tipo: 'doc', coleccion: 'config', id: 'saldos_iniciales' });
    expect(datos.montos).toEqual({ Efectivo: 100, Binance: 50 });
    expect(typeof datos.actualizadoEn).toBe('string');
  });

  it('guardarCierre sobrescribe el mismo id (sin duplicar la semana)', async () => {
    const tienda = await obtenerTienda();

    const base = {
      semanaInicio: '2026-08-03T00:00:00.000Z',
      semanaFin: '2026-08-09T23:59:59.999Z',
      montosVentas: {} as Record<string, number>,
      montosRetiros: {} as Record<string, number>,
      saldoEsperado: {} as Record<string, number>,
      arqueoReal: {} as Record<string, number>,
      diferencia: {} as Record<string, number>,
      totalVentas: 0,
      totalRetiros: 0,
      totalEsperado: 0,
      totalArqueo: 0,
      totalDiferencia: 0,
      fechaCierre: '2026-08-09T20:00:00.000Z',
    };
    await tienda.guardarCierre(base);
    await tienda.guardarCierre(base);

    expect(mocks.setDoc).toHaveBeenCalledTimes(2);
    expect(mocks.setDoc.mock.calls[0][0].id).toBe(mocks.setDoc.mock.calls[1][0].id);
  });
});

describe('TiendaContext - Ventas', () => {
  beforeEach(() => {
    mocks.runTransaction.mockReset();
  });

  const mockTransaccion = (stockActual: number) => {
    mocks.runTransaction.mockImplementation(async (_db: unknown, cb: (t: TransaccionSimulada) => Promise<void>) => {
      const transaccion: TransaccionSimulada = {
        get: vi.fn().mockResolvedValue({
          exists: () => true,
          data: () => ({ stockActual, costoCompra: 5 }),
        }),
        update: vi.fn(),
        set: vi.fn(),
      };
      await cb(transaccion);
      return transaccion;
    });
  };

  it('registrarVenta valida carrito vacío', async () => {
    const tienda = await obtenerTienda();

    await expect(tienda.registrarVenta({ items: [], metodoPago: 'Binance' })).rejects.toThrow('Debe agregar al menos un producto');
    expect(mocks.runTransaction).not.toHaveBeenCalled();
  });

  it('registrarVenta decrementa stock y crea la venta con ganancia calculada', async () => {
    mockTransaccion(10);
    const tienda = await obtenerTienda();

    await tienda.registrarVenta({
      items: [{ productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 2, precioVentaFinal: 15 }],
      metodoPago: 'Binance',
      nombreCliente: 'Cliente A',
    });

    const transaccion = (await mocks.runTransaction.mock.results[0].value) as TransaccionSimulada;
    expect(transaccion.update).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: 'doc', coleccion: 'productos', id: 'p1' }),
      { stockActual: 8 }
    );
    const [refVenta, datosVenta] = transaccion.set.mock.calls[0];
    expect(refVenta).toMatchObject({ tipo: 'doc', coleccion: 'ventas' });
    expect(datosVenta).toMatchObject({
      metodoPago: 'Binance',
      totalUSD: 30,
      gananciaNetaTotal: 20,
      nombreCliente: 'Cliente A',
    });
    expect(datosVenta.items[0]).toMatchObject({ cantidadVendida: 2, precioVentaFinal: 15, gananciaNeta: 20 });
  });

  it('registra automáticamente el cliente y lo vincula a la venta', async () => {
    mockTransaccion(10);
    const tienda = await obtenerTienda();

    await tienda.registrarVenta({
      items: [{ productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 1, precioVentaFinal: 10 }],
      metodoPago: 'Efectivo',
      nombreCliente: 'María Pérez',
      cedulaCliente: 'V-12.345.678',
      telefonoCliente: '0412-1234567',
      direccionCliente: 'Av. Bolívar',
    });

    const transaccion = (await mocks.runTransaction.mock.results[0].value) as TransaccionSimulada;
    const llamadaCliente = transaccion.set.mock.calls.find(
      ([ref]) => (ref as RefSimulada).coleccion === 'clientes'
    );
    expect(llamadaCliente).toBeDefined();

    const [refCliente, datosCliente] = llamadaCliente!;
    expect(refCliente).toMatchObject({ tipo: 'doc', coleccion: 'clientes', id: 'cli_V12345678' });
    expect(datosCliente).toMatchObject({
      nombre: 'María Pérez',
      cedula: 'V-12.345.678',
      telefono: '0412-1234567',
      direccion: 'Av. Bolívar',
    });

    const [, datosVenta] = transaccion.set.mock.calls[0];
    expect(datosVenta).toMatchObject({
      clienteId: 'cli_V12345678',
      nombreCliente: 'María Pérez',
      cedulaCliente: 'V-12.345.678',
    });
  });

  it('usa un nombre de respaldo cuando la venta solo trae cédula', async () => {
    mockTransaccion(10);
    const tienda = await obtenerTienda();

    await tienda.registrarVenta({
      items: [{ productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 1, precioVentaFinal: 10 }],
      metodoPago: 'Efectivo',
      cedulaCliente: 'V-1',
    });

    const transaccion = (await mocks.runTransaction.mock.results[0].value) as TransaccionSimulada;
    const llamadaCliente = transaccion.set.mock.calls.find(
      ([ref]) => (ref as RefSimulada).coleccion === 'clientes'
    );
    expect(llamadaCliente?.[1]).toMatchObject({ nombre: 'Cliente V-1', cedula: 'V-1' });
  });

  it('registrarVenta rechaza cuando el stock no alcanza', async () => {
    mockTransaccion(1);
    const tienda = await obtenerTienda();

    await expect(
      tienda.registrarVenta({
        items: [{ productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 2, precioVentaFinal: 15 }],
        metodoPago: 'Efectivo',
      })
    ).rejects.toThrow(/No hay stock suficiente/);
  });

  it('registrarVenta aplica el incremento solo a la porción pagada en Bs', async () => {
    mockTransaccion(10);
    const tienda = await obtenerTienda();

    await tienda.registrarVenta({
      items: [
        { productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 1, precioVentaFinal: 10 },
        { productoId: 'p2', nombreProducto: 'Cable', cantidadVendida: 1, precioVentaFinal: 5 },
      ],
      pagos: [
        { metodoPago: 'Efectivo', montoUSD: 5 },
        { metodoPago: 'Punto', montoUSD: 10, porcentajeIncremento: 30 },
      ],
      tasaBCV: 40,
    });

    const transaccion = (await mocks.runTransaction.mock.results[0].value) as TransaccionSimulada;
    const [, datosVenta] = transaccion.set.mock.calls[0];
    expect(datosVenta).toMatchObject({
      metodoPago: 'Punto',
      totalUSD: 15,
      totalConIncremento: 18,
      gananciaNetaTotal: 5,
      esPagoMixto: true,
      tasaBCV: 40,
    });
    expect(datosVenta.pagos).toEqual([
      { metodoPago: 'Efectivo', montoUSD: 5, montoConIncremento: 5 },
      { metodoPago: 'Punto', montoUSD: 10, porcentajeIncremento: 30, montoConIncremento: 13, montoBs: 520 },
    ]);
    expect(datosVenta.items[0].porcentajeIncremento).toBeUndefined();
    expect(datosVenta.items[1].porcentajeIncremento).toBeUndefined();
  });

  it('registrarVenta exige tasa BCV cuando hay pagos en bolívares', async () => {
    mockTransaccion(10);
    const tienda = await obtenerTienda();

    await expect(
      tienda.registrarVenta({
        items: [{ productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 1, precioVentaFinal: 10 }],
        pagos: [{ metodoPago: 'Punto', montoUSD: 10 }],
      })
    ).rejects.toThrow(/tasa BCV es obligatoria/i);
  });

  it('registrarVenta rechaza pagos que no cuadran con el total', async () => {
    mockTransaccion(10);
    const tienda = await obtenerTienda();

    await expect(
      tienda.registrarVenta({
        items: [{ productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 1, precioVentaFinal: 10 }],
        pagos: [{ metodoPago: 'Efectivo', montoUSD: 8 }],
      })
    ).rejects.toThrow(/no coinciden con el total/i);
  });

  it('registrarVenta rechaza incrementos en métodos que no son en Bs', async () => {
    mockTransaccion(10);
    const tienda = await obtenerTienda();

    await expect(
      tienda.registrarVenta({
        items: [{ productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 1, precioVentaFinal: 10 }],
        pagos: [{ metodoPago: 'Efectivo', montoUSD: 10, porcentajeIncremento: 30 }],
      })
    ).rejects.toThrow(/Solo los pagos en bolívares admiten incremento/i);
  });
});

describe('TiendaContext - Anulación de ventas', () => {
  beforeEach(() => {
    mocks.runTransaction.mockReset();
  });

  const VENTA_CON_ITEMS = {
    id: 'v1',
    fecha: '2026-11-29T12:00:00.000Z',
    metodoPago: 'Punto',
    anulada: false,
    items: [
      { productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 2, precioVentaFinal: 10, gananciaNeta: 8 },
      { productoId: 'p2', nombreProducto: 'Cable', cantidadVendida: 1, precioVentaFinal: 5, gananciaNeta: 2 },
    ],
    totalUSD: 25,
    gananciaNetaTotal: 10,
    productoId: 'p1',
    nombreProducto: 'Cargador',
    cantidadVendida: 2,
    precioVentaFinal: 10,
    gananciaNeta: 8,
  };

  const mockTransaccionAnular = (venta: Record<string, unknown>) => {
    const operaciones: string[] = [];
    mocks.runTransaction.mockImplementation(async (_db: unknown, cb: (t: TransaccionSimulada) => Promise<void>) => {
      const transaccion: TransaccionSimulada = {
        get: vi.fn().mockImplementation(async (ref: RefSimulada) => {
          operaciones.push(`get:${ref.coleccion}`);
          if (ref.coleccion === 'ventas') {
            return { exists: () => true, data: () => venta };
          }
          return { exists: () => true, data: () => ({ stockActual: 3 }) };
        }),
        update: vi.fn().mockImplementation((ref: RefSimulada) => {
          operaciones.push(`update:${ref.coleccion}`);
        }),
        set: vi.fn(),
      };
      await cb(transaccion);
      return transaccion;
    });
    return operaciones;
  };

  it('lee todos los productos antes de escribir y devuelve el stock', async () => {
    const operaciones = mockTransaccionAnular(VENTA_CON_ITEMS);
    const tienda = await obtenerTienda();

    await tienda.anularVenta('v1');

    const ultimaLecturaProducto = operaciones.lastIndexOf('get:productos');
    const primeraEscritura = operaciones.findIndex(op => op.startsWith('update:'));
    expect(ultimaLecturaProducto).toBeGreaterThan(-1);
    expect(primeraEscritura).toBeGreaterThan(ultimaLecturaProducto);

    const transaccion = (await mocks.runTransaction.mock.results[0].value) as TransaccionSimulada;
    expect(transaccion.update).toHaveBeenCalledWith(
      expect.objectContaining({ coleccion: 'ventas', id: 'v1' }),
      { anulada: true }
    );
    expect(transaccion.update).toHaveBeenCalledWith(
      expect.objectContaining({ coleccion: 'productos', id: 'p1' }),
      { stockActual: 5 }
    );
    expect(transaccion.update).toHaveBeenCalledWith(
      expect.objectContaining({ coleccion: 'productos', id: 'p2' }),
      { stockActual: 4 }
    );
  });

  it('rechaza anular una venta que ya está anulada', async () => {
    mockTransaccionAnular({ ...VENTA_CON_ITEMS, anulada: true });
    const tienda = await obtenerTienda();

    await expect(tienda.anularVenta('v1')).rejects.toThrow('ya ha sido anulada');
  });
});

describe('TiendaContext - Movimientos de inventario', () => {
  beforeEach(() => {
    mocks.runTransaction.mockReset();
  });

  const ITEM_CARGADOR = {
    productoId: 'p1',
    nombreProducto: 'Cargador',
    sku: 'SKU-1',
    cantidad: 3,
  };

  const mockTransaccionMovimiento = (
    stockActual: number,
    movimiento?: Record<string, unknown>
  ) => {
    const operaciones: string[] = [];
    mocks.runTransaction.mockImplementation(async (_db: unknown, cb: (t: TransaccionSimulada) => Promise<void>) => {
      const transaccion: TransaccionSimulada = {
        get: vi.fn().mockImplementation(async (ref: RefSimulada) => {
          operaciones.push(`get:${ref.coleccion}`);
          if (ref.coleccion === 'movimientos_inventario') {
            return { exists: () => Boolean(movimiento), data: () => movimiento ?? {} };
          }
          return { exists: () => true, data: () => ({ stockActual }) };
        }),
        update: vi.fn().mockImplementation((ref: RefSimulada) => {
          operaciones.push(`update:${ref.coleccion}`);
        }),
        set: vi.fn().mockImplementation((ref: RefSimulada) => {
          operaciones.push(`set:${ref.coleccion}`);
        }),
      };
      await cb(transaccion);
      return transaccion;
    });
    return operaciones;
  };

  it('registrarEntradaStock suma stock y crea el lote como entrada', async () => {
    const operaciones = mockTransaccionMovimiento(5);
    const tienda = await obtenerTienda();

    await tienda.registrarEntradaStock({ items: [ITEM_CARGADOR] });

    const transaccion = (await mocks.runTransaction.mock.results[0].value) as TransaccionSimulada;
    expect(transaccion.update).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: 'doc', coleccion: 'productos', id: 'p1' }),
      { stockActual: 8 }
    );

    const [refMovimiento, datos] = transaccion.set.mock.calls[0];
    expect(refMovimiento).toMatchObject({ tipo: 'doc', coleccion: 'movimientos_inventario' });
    expect(datos).toMatchObject({
      tipo: 'entrada',
      items: [ITEM_CARGADOR],
      registradoPor: 'u1',
    });
    expect(typeof datos.fecha).toBe('string');

    const ultimaLectura = operaciones.lastIndexOf('get:productos');
    const primeraEscritura = operaciones.findIndex(op => op.startsWith('update:') || op.startsWith('set:'));
    expect(primeraEscritura).toBeGreaterThan(ultimaLectura);
  });

  it('registrarSalidaStock descuenta stock y guarda el motivo', async () => {
    mockTransaccionMovimiento(5);
    const tienda = await obtenerTienda();

    await tienda.registrarSalidaStock({ items: [ITEM_CARGADOR], motivo: 'Merma' });

    const transaccion = (await mocks.runTransaction.mock.results[0].value) as TransaccionSimulada;
    expect(transaccion.update).toHaveBeenCalledWith(
      expect.objectContaining({ coleccion: 'productos', id: 'p1' }),
      { stockActual: 2 }
    );
    const [, datos] = transaccion.set.mock.calls[0];
    expect(datos).toMatchObject({ tipo: 'salida', motivo: 'Merma' });
  });

  it('registrarSalidaStock rechaza cuando el stock no alcanza', async () => {
    mockTransaccionMovimiento(2);
    const tienda = await obtenerTienda();

    await expect(tienda.registrarSalidaStock({ items: [ITEM_CARGADOR] })).rejects.toThrow(
      /No hay stock suficiente/
    );
  });

  it('valida el detalle antes de abrir la transacción', async () => {
    const tienda = await obtenerTienda();

    await expect(tienda.registrarEntradaStock({ items: [] })).rejects.toThrow(
      'Debe agregar al menos un producto'
    );
    await expect(
      tienda.registrarEntradaStock({ items: [ITEM_CARGADOR, ITEM_CARGADOR] })
    ).rejects.toThrow(/repetido/);
    await expect(
      tienda.registrarEntradaStock({ items: [{ ...ITEM_CARGADOR, cantidad: 1.5 }] })
    ).rejects.toThrow(/entero mayor que cero/);
    expect(mocks.runTransaction).not.toHaveBeenCalled();
  });

  it('anularMovimientoStock revierte una entrada y la marca anulada', async () => {
    const movimiento = {
      tipo: 'entrada',
      fecha: '2026-12-15T12:00:00.000Z',
      items: [{ productoId: 'p1', nombreProducto: 'Cargador', cantidad: 3 }],
    };
    const operaciones = mockTransaccionMovimiento(5, movimiento);
    const tienda = await obtenerTienda();

    await tienda.anularMovimientoStock('m1');

    const transaccion = (await mocks.runTransaction.mock.results[0].value) as TransaccionSimulada;
    expect(transaccion.update).toHaveBeenCalledWith(
      expect.objectContaining({ coleccion: 'productos', id: 'p1' }),
      { stockActual: 2 }
    );
    expect(transaccion.update).toHaveBeenCalledWith(
      expect.objectContaining({ coleccion: 'movimientos_inventario', id: 'm1' }),
      expect.objectContaining({ anulada: true })
    );

    const ultimaLectura = operaciones.lastIndexOf('get:productos');
    const primeraEscritura = operaciones.findIndex(op => op.startsWith('update:'));
    expect(primeraEscritura).toBeGreaterThan(ultimaLectura);
  });

  it('anularMovimientoStock devuelve stock al anular una salida manual', async () => {
    const movimiento = {
      tipo: 'salida',
      fecha: '2026-12-16T12:00:00.000Z',
      items: [{ productoId: 'p1', nombreProducto: 'Cargador', cantidad: 3 }],
      motivo: 'Merma',
    };
    mockTransaccionMovimiento(5, movimiento);
    const tienda = await obtenerTienda();

    await tienda.anularMovimientoStock('m2');

    const transaccion = (await mocks.runTransaction.mock.results[0].value) as TransaccionSimulada;
    expect(transaccion.update).toHaveBeenCalledWith(
      expect.objectContaining({ coleccion: 'productos', id: 'p1' }),
      { stockActual: 8 }
    );
  });

  it('rechaza anular una entrada si el stock actual es menor a lo ingresado', async () => {
    const movimiento = {
      tipo: 'entrada',
      fecha: '2026-12-15T12:00:00.000Z',
      items: [{ productoId: 'p1', nombreProducto: 'Cargador', cantidad: 3 }],
    };
    mockTransaccionMovimiento(1, movimiento);
    const tienda = await obtenerTienda();

    await expect(tienda.anularMovimientoStock('m1')).rejects.toThrow(/stock actual/);
  });

  it('rechaza anular un movimiento que ya está anulado o no existe', async () => {
    mockTransaccionMovimiento(5, {
      tipo: 'entrada',
      fecha: '2026-12-15T12:00:00.000Z',
      items: [{ productoId: 'p1', nombreProducto: 'Cargador', cantidad: 1 }],
      anulada: true,
    });
    const tienda = await obtenerTienda();
    await expect(tienda.anularMovimientoStock('m1')).rejects.toThrow('ya ha sido anulado');

    mockTransaccionMovimiento(5, undefined);
    await expect(tienda.anularMovimientoStock('m-inexistente')).rejects.toThrow('no existe');
  });
});
