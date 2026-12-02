import { describe, it, expect } from 'vitest';
import {
  normalizarCedula,
  normalizarNombre,
  generarIdCliente,
  construirDatosCliente,
  obtenerIdClienteVenta,
  construirResumenClientes,
} from '@/utils/clientes';
import { Cliente, Venta } from '@/types';

const ventaBase: Venta = {
  id: 'v1',
  fecha: '2026-12-01T12:00:00.000Z',
  metodoPago: 'Efectivo',
  clienteId: 'cli_V12345678',
  nombreCliente: 'María Pérez',
  cedulaCliente: 'V-12.345.678',
  telefonoCliente: '0412-1234567',
  direccionCliente: 'Av. Bolívar',
  productoId: 'p1',
  nombreProducto: 'Cargador',
  cantidadVendida: 1,
  precioVentaFinal: 10,
  gananciaNeta: 4,
  items: [
    { productoId: 'p1', nombreProducto: 'Cargador', cantidadVendida: 1, precioVentaFinal: 10, gananciaNeta: 4 },
  ],
  totalUSD: 10,
  gananciaNetaTotal: 4,
};

const clienteBase: Cliente = {
  id: 'cli_V12345678',
  nombre: 'María Pérez',
  cedula: 'V-12.345.678',
  telefono: '0412-1234567',
  direccion: 'Av. Bolívar',
  creadoEn: '2026-11-01T12:00:00.000Z',
  actualizadoEn: '2026-11-01T12:00:00.000Z',
};

describe('normalizarCedula', () => {
  it('elimina puntos, guiones y espacios y convierte a mayúsculas', () => {
    expect(normalizarCedula(' v-12.345.678 ')).toBe('V12345678');
    expect(normalizarCedula('J-12345678-9')).toBe('J123456789');
    expect(normalizarCedula(undefined)).toBe('');
  });
});

describe('normalizarNombre', () => {
  it('convierte a minúsculas, elimina acentos y separa palabras con guiones', () => {
    expect(normalizarNombre('  José   Ángel  ')).toBe('jose-angel');
    expect(normalizarNombre('María Pérez')).toBe('maria-perez');
    expect(normalizarNombre('')).toBe('');
  });
});

describe('generarIdCliente', () => {
  it('prioriza la cédula normalizada', () => {
    expect(generarIdCliente('María Pérez', 'V-12.345.678')).toBe('cli_V12345678');
  });

  it('usa el nombre normalizado cuando no hay cédula', () => {
    expect(generarIdCliente('María Pérez')).toBe('cli_nombre_maria-perez');
  });

  it('devuelve null sin nombre ni cédula', () => {
    expect(generarIdCliente('', '')).toBeNull();
    expect(generarIdCliente(undefined, undefined)).toBeNull();
  });
});

describe('construirDatosCliente', () => {
  it('devuelve null cuando no hay nombre ni cédula', () => {
    expect(construirDatosCliente({ telefonoCliente: '0412-0000000' })).toBeNull();
  });

  it('construye los datos normalizados y usa la cédula como id', () => {
    const datos = construirDatosCliente({
      nombreCliente: '  María Pérez ',
      cedulaCliente: ' V-12.345.678 ',
      telefonoCliente: ' 0412-1234567 ',
      direccionCliente: ' Av. Bolívar ',
    });

    expect(datos).toEqual({
      id: 'cli_V12345678',
      nombre: 'María Pérez',
      cedula: 'V-12.345.678',
      telefono: '0412-1234567',
      direccion: 'Av. Bolívar',
    });
  });

  it('permite registrar un cliente solo con cédula', () => {
    const datos = construirDatosCliente({ cedulaCliente: 'V-1' });

    expect(datos).toEqual({ id: 'cli_V1', nombre: '', cedula: 'V-1' });
  });
});

describe('obtenerIdClienteVenta', () => {
  it('usa el clienteId de la venta cuando existe', () => {
    expect(obtenerIdClienteVenta(ventaBase)).toBe('cli_V12345678');
  });

  it('reconstruye el id en ventas históricas sin clienteId', () => {
    expect(
      obtenerIdClienteVenta({
        nombreCliente: 'María Pérez',
        cedulaCliente: 'V-12.345.678',
      })
    ).toBe('cli_V12345678');
  });
});

describe('construirResumenClientes', () => {
  it('acumula compras y montos cobrados del cliente registrado', () => {
    const resumen = construirResumenClientes([clienteBase], [ventaBase]);

    expect(resumen).toHaveLength(1);
    expect(resumen[0]).toMatchObject({
      registrado: true,
      totalCompras: 1,
      montoTotalCompras: 10,
      ultimaCompra: ventaBase.fecha,
    });
    expect(resumen[0].cliente.nombre).toBe('María Pérez');
  });

  it('incluye clientes históricos detectados en ventas sin documento', () => {
    const ventaHistorica: Venta = {
      ...ventaBase,
      id: 'v2',
      clienteId: undefined,
      nombreCliente: 'Pedro Gómez',
      cedulaCliente: 'V-99.999.999',
    };

    const resumen = construirResumenClientes([], [ventaHistorica]);

    expect(resumen).toHaveLength(1);
    expect(resumen[0]).toMatchObject({
      registrado: false,
      totalCompras: 1,
      montoTotalCompras: 10,
    });
    expect(resumen[0].cliente.id).toBe('cli_V99999999');
    expect(resumen[0].cliente.nombre).toBe('Pedro Gómez');
  });

  it('excluye ventas anuladas de las compras y del monto', () => {
    const ventaAnulada: Venta = { ...ventaBase, id: 'v3', anulada: true };

    const resumen = construirResumenClientes([clienteBase], [ventaBase, ventaAnulada]);

    expect(resumen[0].totalCompras).toBe(1);
    expect(resumen[0].montoTotalCompras).toBe(10);
  });

  it('usa el total cobrado con incremento en Bs', () => {
    const ventaConIncremento: Venta = {
      ...ventaBase,
      totalConIncremento: 13,
      items: [
        {
          productoId: 'p1',
          nombreProducto: 'Cargador',
          cantidadVendida: 1,
          precioVentaFinal: 10,
          gananciaNeta: 4,
          porcentajeIncremento: 30,
          precioConIncremento: 13,
        },
      ],
    };

    const resumen = construirResumenClientes([clienteBase], [ventaConIncremento]);

    expect(resumen[0].montoTotalCompras).toBe(13);
  });

  it('acumula varias ventas y conserva la última compra más reciente', () => {
    const ventaAntigua: Venta = { ...ventaBase, id: 'v4', fecha: '2026-11-01T10:00:00.000Z' };
    const ventaNueva: Venta = { ...ventaBase, id: 'v5', fecha: '2026-12-02T10:00:00.000Z' };

    const resumen = construirResumenClientes([clienteBase], [ventaAntigua, ventaNueva]);

    expect(resumen[0].totalCompras).toBe(2);
    expect(resumen[0].montoTotalCompras).toBe(20);
    expect(resumen[0].ultimaCompra).toBe(ventaNueva.fecha);
  });
});
