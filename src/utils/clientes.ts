import { Cliente, Venta, obtenerTotalVentaCobrada } from '@/types';

/**
 * Normaliza una cédula o RIF para usarla como identificador estable.
 * Elimina espacios, guiones, puntos y cualquier carácter no alfanumérico.
 */
export const normalizarCedula = (valor?: string): string =>
  (valor ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

/**
 * Normaliza un nombre para comparaciones y para construir ids legibles.
 * Convierte a minúsculas, elimina acentos y reemplaza separadores por guiones.
 */
export const normalizarNombre = (valor?: string): string =>
  (valor ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Genera un id determinista para el documento del cliente.
 * La cédula tiene prioridad; si no existe, se usa el nombre normalizado.
 */
export const generarIdCliente = (nombre?: string, cedula?: string): string | null => {
  const cedulaNormalizada = normalizarCedula(cedula);
  if (cedulaNormalizada) return `cli_${cedulaNormalizada}`;

  const nombreNormalizado = normalizarNombre(nombre);
  if (!nombreNormalizado) return null;

  return `cli_nombre_${nombreNormalizado}`;
};

export interface DatosCliente {
  id: string;
  nombre: string;
  cedula?: string;
  telefono?: string;
  direccion?: string;
}

/**
 * Extrae y normaliza los datos de cliente enviados desde el formulario de venta.
 * Devuelve `null` cuando no hay nombre ni cédula, o cuando no se puede generar un id.
 *
 * `nombre` conserva el valor escrito por el usuario (puede venir vacío si solo
 * se capturó la cédula); el llamador decide el nombre de respaldo al persistir.
 */
export const construirDatosCliente = (datos: {
  nombreCliente?: string;
  cedulaCliente?: string;
  telefonoCliente?: string;
  direccionCliente?: string;
}): DatosCliente | null => {
  const nombre = (datos.nombreCliente ?? '').trim();
  const cedula = (datos.cedulaCliente ?? '').trim();
  const telefono = (datos.telefonoCliente ?? '').trim();
  const direccion = (datos.direccionCliente ?? '').trim();

  if (!nombre && !cedula) return null;

  const id = generarIdCliente(nombre, cedula);
  if (!id) return null;

  return {
    id,
    nombre,
    ...(cedula && { cedula }),
    ...(telefono && { telefono }),
    ...(direccion && { direccion }),
  };
};

/** Obtiene el id de cliente asociado a una venta (nuevo o histórico). */
export const obtenerIdClienteVenta = (
  venta: Pick<Venta, 'clienteId' | 'nombreCliente' | 'cedulaCliente'>
): string | null => {
  if (venta.clienteId) return venta.clienteId;
  return generarIdCliente(venta.nombreCliente, venta.cedulaCliente);
};

export interface ResumenCliente {
  cliente: Cliente;
  registrado: boolean;
  totalCompras: number;
  montoTotalCompras: number;
  ultimaCompra: string | null;
}

/**
 * Construye la cartera de clientes combinando los documentos registrados con
 * los clientes detectados en ventas históricas que aún no tienen documento.
 *
 * Las ventas anuladas no suman compras ni montos. El monto acumulado usa el
 * total realmente cobrado (incluye incremento por pago en Bs).
 */
export const construirResumenClientes = (
  clientes: Cliente[],
  ventas: Venta[]
): ResumenCliente[] => {
  const mapa = new Map<string, ResumenCliente>();

  for (const cliente of clientes) {
    if (!cliente?.id) continue;
    mapa.set(cliente.id, {
      cliente,
      registrado: true,
      totalCompras: 0,
      montoTotalCompras: 0,
      ultimaCompra: null,
    });
  }

  for (const venta of ventas) {
    if (venta.anulada) continue;

    const id = obtenerIdClienteVenta(venta);
    if (!id) continue;

    const nombreVenta = (venta.nombreCliente ?? '').trim();
    const cedulaVenta = (venta.cedulaCliente ?? '').trim();
    const telefonoVenta = (venta.telefonoCliente ?? '').trim();
    const direccionVenta = (venta.direccionCliente ?? '').trim();

    let resumen = mapa.get(id);

    if (!resumen) {
      resumen = {
        cliente: {
          id,
          nombre: nombreVenta || `Cliente ${cedulaVenta}`.trim(),
          ...(cedulaVenta && { cedula: cedulaVenta }),
          ...(telefonoVenta && { telefono: telefonoVenta }),
          ...(direccionVenta && { direccion: direccionVenta }),
          creadoEn: venta.fecha,
          actualizadoEn: venta.fecha,
        },
        registrado: false,
        totalCompras: 0,
        montoTotalCompras: 0,
        ultimaCompra: null,
      };
      mapa.set(id, resumen);
    }

    // Los datos de contacto de un cliente histórico se toman de su venta más reciente.
    const esMasReciente =
      !resumen.ultimaCompra ||
      new Date(venta.fecha).getTime() >= new Date(resumen.ultimaCompra).getTime();

    if (!resumen.registrado && esMasReciente) {
      if (nombreVenta) resumen.cliente.nombre = nombreVenta;
      if (cedulaVenta) resumen.cliente.cedula = cedulaVenta;
      if (telefonoVenta) resumen.cliente.telefono = telefonoVenta;
      if (direccionVenta) resumen.cliente.direccion = direccionVenta;
      resumen.cliente.actualizadoEn = venta.fecha;
    }

    resumen.totalCompras += 1;
    resumen.montoTotalCompras += obtenerTotalVentaCobrada(venta);

    if (esMasReciente) resumen.ultimaCompra = venta.fecha;
  }

  return [...mapa.values()]
    .map(resumen => ({
      ...resumen,
      montoTotalCompras: Math.round(resumen.montoTotalCompras * 100) / 100,
    }))
    .sort((a, b) => a.cliente.nombre.localeCompare(b.cliente.nombre, 'es'));
};
