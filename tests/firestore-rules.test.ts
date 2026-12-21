import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';

// El test solo corre cuando la CLI levanta el emulador (firebase emulators:exec)
const HOST_PUERTO_EMULADOR = process.env.FIRESTORE_EMULATOR_HOST ?? process.env.FIREBASE_FIRESTORE_EMULATOR_HOST ?? '';
const CON_EMULADOR = HOST_PUERTO_EMULADOR.length > 0;
const [HOST_EMULADOR = '127.0.0.1', PUERTO_EMULADOR_STR = '8080'] = HOST_PUERTO_EMULADOR.split(':');
const PUERTO_EMULADOR = Number(PUERTO_EMULADOR_STR);

const PROYECTO = 'nanotech-f12ac';

const VENTA_BINANCE = {
  fecha: new Date().toISOString(),
  metodoPago: 'Binance',
  productoId: 'p1',
  nombreProducto: 'Protector',
  cantidadVendida: 1,
  precioVentaFinal: 10,
  gananciaNeta: 5,
  items: [
    { productoId: 'p1', nombreProducto: 'Protector', cantidadVendida: 1, precioVentaFinal: 10, gananciaNeta: 5 },
  ],
  totalUSD: 10,
  gananciaNetaTotal: 5,
};

const CIERRE_VALIDO = {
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
  registradoPorEmail: 'operador@manotech.com',
  fechaCierre: '2026-08-09T20:00:00.000Z',
  observaciones: 'Cierre correcto',
};

const RETIRO_VALIDO = {
  metodoPago: 'Efectivo',
  monto: 40,
  concepto: 'Pago a proveedor',
  fecha: '2026-08-04T10:00:00.000Z',
  registradoPor: 'u1',
  registradoPorEmail: 'operador@manotech.com',
};

const VENTA_LEGACY = {
  fecha: new Date().toISOString(),
  metodoPago: 'Efectivo',
  productoId: 'p1',
  nombreProducto: 'Protector',
  cantidadVendida: 1,
  precioVentaFinal: 10,
  gananciaNeta: 5,
};

const CLIENTE_VALIDO = {
  nombre: 'María Pérez',
  cedula: 'V-12345678',
  telefono: '0412-1234567',
  direccion: 'Av. Bolívar',
  creadoEn: '2026-12-01T10:00:00.000Z',
  actualizadoEn: '2026-12-01T10:00:00.000Z',
};

const MOVIMIENTO_VALIDO = {
  tipo: 'entrada',
  fecha: '2026-12-20T10:00:00.000Z',
  items: [{ productoId: 'p1', nombreProducto: 'Cargador', sku: 'SKU-1', cantidad: 2 }],
  registradoPor: 'u1',
  registradoPorEmail: 'operador@manotech.com',
};

describe.runIf(CON_EMULADOR)('Reglas de Firestore - Módulo de Caja (emulador local)', () => {
  let entorno: RulesTestEnvironment;
  let autenticado: ReturnType<RulesTestEnvironment['authenticatedContext']>;
  let anonimo: ReturnType<RulesTestEnvironment['unauthenticatedContext']>;

  beforeAll(async () => {
    entorno = await initializeTestEnvironment({
      projectId: PROYECTO,
      firestore: {
        host: HOST_EMULADOR,
        port: PUERTO_EMULADOR,
        rules: readFileSync('firestore.rules', 'utf8'),
      },
    });
    autenticado = entorno.authenticatedContext('u1', { email: 'operador@manotech.com' });
    anonimo = entorno.unauthenticatedContext();

    await entorno.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc('usuarios/u1').set({
        uid: 'u1',
        email: 'operador@manotech.com',
        rol: 'operador',
        bloqueado: false,
        primerInicio: false,
        creadoEn: new Date().toISOString(),
      });
    });
  });

  afterAll(async () => {
    await entorno.cleanup();
  });

  describe('Sin autenticación', () => {
    it('rechaza toda escritura en retiros', async () => {
      await expect(
        anonimo.firestore().collection('retiros').add(RETIRO_VALIDO)
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza toda escritura en cierres', async () => {
      await expect(
        anonimo.firestore().collection('cierres').doc(CIERRE_VALIDO.semanaInicio).set(CIERRE_VALIDO)
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza toda escritura en ventas', async () => {
      await expect(
        anonimo.firestore().collection('ventas').add(VENTA_BINANCE)
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });
  });

  describe('Retiros', () => {
    it('permite crear un retiro válido por método', async () => {
      await expect(
        autenticado.firestore().collection('retiros').add(RETIRO_VALIDO)
      ).resolves.toBeDefined();
    });

    it('rechaza un retiro con monto negativo', async () => {
      await expect(
        autenticado.firestore().collection('retiros').add({ ...RETIRO_VALIDO, monto: -5 })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza un retiro con método de pago fuera del whitelist', async () => {
      await expect(
        autenticado.firestore().collection('retiros').add({ ...RETIRO_VALIDO, metodoPago: 'Cripto' })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('permite eliminar un retiro propio', async () => {
      const ref = await autenticado.firestore().collection('retiros').add(RETIRO_VALIDO);
      await expect(autenticado.firestore().doc(`retiros/${ref.id}`).delete()).resolves.toBeUndefined();
    });
  });

  describe('Cierres', () => {
    it('permite crear un cierre válido', async () => {
      await expect(
        autenticado.firestore().collection('cierres').doc(CIERRE_VALIDO.semanaInicio).set(CIERRE_VALIDO)
      ).resolves.toBeUndefined();
    });

    it('permite editar (corregir) un cierre existente', async () => {
      const ref = autenticado.firestore().collection('cierres').doc(CIERRE_VALIDO.semanaInicio);
      await ref.set(CIERRE_VALIDO);
      await expect(ref.update({ observaciones: 'Corrección de arqueo' })).resolves.toBeUndefined();
    });

    it('rechaza el borrado de un cierre (registro contable)', async () => {
      const ref = autenticado.firestore().collection('cierres').doc('2026-08-10T00:00:00.000Z');
      await ref.set({ ...CIERRE_VALIDO, semanaInicio: '2026-08-10T00:00:00.000Z' });
      await expect(ref.delete()).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('permite diferencia negativa (faltante de caja)', async () => {
      const ref = autenticado.firestore().collection('cierres').doc('2026-08-17T00:00:00.000Z');
      const conFaltante = {
        ...CIERRE_VALIDO,
        semanaInicio: '2026-08-17T00:00:00.000Z',
        semanaFin: '2026-08-23T23:59:59.999Z',
        arqueoReal: { Efectivo: 60 },
        diferencia: { Efectivo: -10 },
        totalArqueo: 60,
        totalDiferencia: -10,
      };
      await expect(ref.set(conFaltante)).resolves.toBeUndefined();
    });

    it('rechaza montos totales negativos', async () => {
      const ref = autenticado.firestore().collection('cierres').doc('2026-08-24T00:00:00.000Z');
      await expect(
        ref.set({ ...CIERRE_VALIDO, semanaInicio: '2026-08-24T00:00:00.000Z', totalVentas: -1 })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });
  });

  describe('Clientes', () => {
    it('permite crear un cliente válido autenticado', async () => {
      await expect(
        autenticado.firestore().collection('clientes').doc('cli_V12345678').set(CLIENTE_VALIDO)
      ).resolves.toBeUndefined();
    });

    it('permite actualizar los datos de contacto del cliente', async () => {
      const ref = autenticado.firestore().collection('clientes').doc('cli_V12345678');

      await expect(
        ref.set({ telefono: '0414-7654321', actualizadoEn: '2026-12-02T10:00:00.000Z' }, { merge: true })
      ).resolves.toBeUndefined();
    });

    it('rechaza un cliente sin nombre', async () => {
      await expect(
        autenticado.firestore().collection('clientes').doc('cli_sin_nombre').set({
          ...CLIENTE_VALIDO,
          nombre: '',
        })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza un cliente sin fechas de control', async () => {
      const sinFechas: Record<string, unknown> = { ...CLIENTE_VALIDO };
      delete sinFechas.creadoEn;
      delete sinFechas.actualizadoEn;

      await expect(
        autenticado.firestore().collection('clientes').doc('cli_sin_fechas').set(sinFechas)
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza la escritura anónima en clientes', async () => {
      await expect(
        anonimo.firestore().collection('clientes').doc('cli_anonimo').set(CLIENTE_VALIDO)
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });
  });

  describe('Ventas con Binance', () => {
    it('permite registrar una venta con metodoPago Binance', async () => {
      await expect(
        autenticado.firestore().collection('ventas').add(VENTA_BINANCE)
      ).resolves.toBeDefined();
    });

    it('rechaza un método de pago desconocido', async () => {
      await expect(
        autenticado.firestore().collection('ventas').add({ ...VENTA_BINANCE, metodoPago: 'Cripto' })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza montos de venta negativos', async () => {
      await expect(
        autenticado.firestore().collection('ventas').add({ ...VENTA_BINANCE, totalUSD: -10 })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza ganancia neta negativa en formato legacy', async () => {
      await expect(
        autenticado.firestore().collection('ventas').add({ ...VENTA_LEGACY, gananciaNeta: -5 })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza items que no son una lista', async () => {
      await expect(
        autenticado.firestore().collection('ventas').add({ ...VENTA_BINANCE, items: 'no-lista' })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('permite una venta con pago dividido y tasa BCV', async () => {
      await expect(
        autenticado.firestore().collection('ventas').add({
          ...VENTA_BINANCE,
          metodoPago: 'Punto',
          totalConIncremento: 55,
          esPagoMixto: true,
          tasaBCV: 40,
          pagos: [
            { metodoPago: 'Efectivo', montoUSD: 25, montoConIncremento: 25 },
            { metodoPago: 'Punto', montoUSD: 25, porcentajeIncremento: 20, montoConIncremento: 30, montoBs: 1200 },
          ],
        })
      ).resolves.toBeDefined();
    });

    it('rechaza un pago dividido con más de 6 porciones', async () => {
      await expect(
        autenticado.firestore().collection('ventas').add({
          ...VENTA_BINANCE,
          pagos: Array.from({ length: 7 }, () => ({
            metodoPago: 'Efectivo',
            montoUSD: 1,
            montoConIncremento: 1,
          })),
        })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza una tasa BCV no positiva', async () => {
      await expect(
        autenticado.firestore().collection('ventas').add({ ...VENTA_BINANCE, tasaBCV: 0 })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });
  });

  describe('Anulación de ventas', () => {
    const PRODUCTO = {
      sku: 'SKU-ANULAR',
      nombre: 'Protector de prueba',
      marca: 'Generic',
      categoria: 'Protectores',
      costoCompra: 2,
      precioVenta: 8,
      stockActual: 5,
      stockMinimo: 1,
    };

    const VENTA_ANULAR = {
      ...VENTA_BINANCE,
      metodoPago: 'Punto',
      productoId: 'prod-anular',
      nombreProducto: 'Protector de prueba',
      cantidadVendida: 2,
      precioVentaFinal: 8,
      gananciaNeta: 12,
      items: [
        {
          productoId: 'prod-anular',
          nombreProducto: 'Protector de prueba',
          cantidadVendida: 2,
          precioVentaFinal: 8,
          gananciaNeta: 12,
          porcentajeIncremento: 30,
          precioConIncremento: 10.4,
        },
      ],
      totalUSD: 16,
      gananciaNetaTotal: 12,
      totalConIncremento: 20.8,
    };

    it('permite marcar la venta como anulada y devolver el stock', async () => {
      await entorno.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await db.doc('productos/prod-anular').set(PRODUCTO);
        await db.doc('ventas/venta-anular').set(VENTA_ANULAR);
      });

      const db = autenticado.firestore();

      await expect(
        db.runTransaction(async (transaction) => {
          const ventaRef = db.doc('ventas/venta-anular');
          const productoRef = db.doc('productos/prod-anular');

          // Todas las lecturas antes de cualquier escritura
          const ventaSnap = await transaction.get(ventaRef);
          const productoSnap = await transaction.get(productoRef);
          if (!ventaSnap.exists) throw new Error('La venta de prueba no existe.');

          const stockActual = productoSnap.data()?.stockActual ?? 0;

          transaction.update(ventaRef, { anulada: true });
          transaction.update(productoRef, { stockActual: stockActual + 2 });
        })
      ).resolves.toBeUndefined();

      await entorno.withSecurityRulesDisabled(async (ctx) => {
        const venta = await ctx.firestore().doc('ventas/venta-anular').get();
        const producto = await ctx.firestore().doc('productos/prod-anular').get();
        expect(venta.data()?.anulada).toBe(true);
        expect(producto.data()?.stockActual).toBe(7);
      });
    });
  });

  describe('Movimientos de inventario', () => {
    it('rechaza la escritura anónima en movimientos', async () => {
      await expect(
        anonimo.firestore().collection('movimientos_inventario').add(MOVIMIENTO_VALIDO)
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('permite crear una entrada por lote autenticada', async () => {
      await expect(
        autenticado.firestore().collection('movimientos_inventario').add(MOVIMIENTO_VALIDO)
      ).resolves.toBeDefined();
    });

    it('permite crear una salida manual con motivo', async () => {
      await expect(
        autenticado.firestore().collection('movimientos_inventario').add({
          ...MOVIMIENTO_VALIDO,
          tipo: 'salida',
          motivo: 'Merma',
        })
      ).resolves.toBeDefined();
    });

    it('rechaza un tipo de movimiento desconocido', async () => {
      await expect(
        autenticado.firestore().collection('movimientos_inventario').add({
          ...MOVIMIENTO_VALIDO,
          tipo: 'ajuste',
        })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza un movimiento sin productos', async () => {
      await expect(
        autenticado.firestore().collection('movimientos_inventario').add({
          ...MOVIMIENTO_VALIDO,
          items: [],
        })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza un lote con más de 50 productos', async () => {
      await expect(
        autenticado.firestore().collection('movimientos_inventario').add({
          ...MOVIMIENTO_VALIDO,
          items: Array.from({ length: 51 }, (_, indice) => ({
            productoId: `p${indice}`,
            nombreProducto: 'Producto',
            cantidad: 1,
          })),
        })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza crear un movimiento ya anulado', async () => {
      await expect(
        autenticado.firestore().collection('movimientos_inventario').add({
          ...MOVIMIENTO_VALIDO,
          anulada: true,
        })
      ).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('permite marcar un movimiento como anulado sin editar sus items', async () => {
      const ref = autenticado.firestore().collection('movimientos_inventario').doc('mov-anular');
      await ref.set(MOVIMIENTO_VALIDO);

      await expect(
        ref.update({ anulada: true, anuladaEn: '2026-12-20T11:00:00.000Z' })
      ).resolves.toBeUndefined();

      await expect(ref.update({ items: [] })).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza desmarcar un movimiento anulado', async () => {
      const ref = autenticado.firestore().collection('movimientos_inventario').doc('mov-desanular');
      await ref.set(MOVIMIENTO_VALIDO);
      await ref.update({ anulada: true, anuladaEn: '2026-12-20T11:00:00.000Z' });

      await expect(ref.update({ anulada: false })).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });

    it('rechaza el borrado de un movimiento (registro de auditoría)', async () => {
      const ref = autenticado.firestore().collection('movimientos_inventario').doc('mov-borrar');
      await ref.set(MOVIMIENTO_VALIDO);

      await expect(ref.delete()).rejects.toThrow(/permission-denied|PERMISSION_DENIED/);
    });
  });
});
