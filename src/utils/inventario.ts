import {
  MovimientoHistorial,
  MovimientoInventario,
  Venta,
  esVentaMultiProducto,
} from '@/types';

/**
 * Convierte una venta registrada en una salida del historial de inventario.
 * Las ventas anuladas se conservan con la marca correspondiente para auditoría.
 */
export const construirMovimientoDesdeVenta = (venta: Venta): MovimientoHistorial => {
  const items = esVentaMultiProducto(venta)
    ? venta.items!.map(item => ({
        productoId: item.productoId,
        nombreProducto: item.nombreProducto,
        cantidad: item.cantidadVendida,
      }))
    : [
        {
          productoId: venta.productoId,
          nombreProducto: venta.nombreProducto,
          cantidad: venta.cantidadVendida || 1,
        },
      ];

  return {
    id: venta.id,
    tipo: 'salida',
    origen: 'venta',
    fecha: venta.fecha,
    items,
    anulada: venta.anulada === true,
  };
};

/** Ordena movimientos del más reciente al más antiguo. */
export const ordenarMovimientosPorFecha = (
  movimientos: MovimientoHistorial[]
): MovimientoHistorial[] => {
  const tiempo = (movimiento: MovimientoHistorial) => {
    const valor = new Date(movimiento.fecha).getTime();
    return Number.isNaN(valor) ? 0 : valor;
  };

  return [...movimientos].sort((a, b) => tiempo(b) - tiempo(a));
};

/**
 * Combina las entradas, las salidas manuales y las ventas en un único historial.
 * Las ventas se leen de `/ventas`, por lo que no se duplican en Firestore.
 */
export const construirHistorialMovimientos = (
  movimientos: MovimientoInventario[],
  ventas: Venta[]
): MovimientoHistorial[] => {
  const manuales: MovimientoHistorial[] = movimientos.map(movimiento => ({
    ...movimiento,
    origen: movimiento.tipo,
  }));

  const ventasComoSalidas = ventas.map(construirMovimientoDesdeVenta);

  return ordenarMovimientosPorFecha([...manuales, ...ventasComoSalidas]);
};

/** Suma las unidades de todos los productos de un movimiento. */
export const obtenerUnidadesMovimiento = (movimiento: MovimientoHistorial): number =>
  movimiento.items.reduce((acc, item) => acc + (item.cantidad || 0), 0);

/** Resumen corto de los productos de un movimiento. */
export const obtenerResumenMovimiento = (movimiento: MovimientoHistorial): string => {
  const nombres = movimiento.items.map(item => item.nombreProducto);
  if (nombres.length === 0) return 'Sin productos';
  if (nombres.length <= 2) return nombres.join(' + ');
  return `${nombres[0]} + ${nombres.length - 1} más`;
};

/** Filtra el historial por producto, SKU, motivo o nota. */
export const filtrarMovimientos = (
  movimientos: MovimientoHistorial[],
  termino: string
): MovimientoHistorial[] => {
  const busqueda = termino.trim().toLowerCase();
  if (!busqueda) return movimientos;

  return movimientos.filter(movimiento => {
    const coincideProducto = movimiento.items.some(item =>
      item.nombreProducto.toLowerCase().includes(busqueda) ||
      (item.sku ?? '').toLowerCase().includes(busqueda)
    );

    return (
      coincideProducto ||
      (movimiento.motivo ?? '').toLowerCase().includes(busqueda) ||
      (movimiento.nota ?? '').toLowerCase().includes(busqueda)
    );
  });
};

/** Totales de un conjunto de movimientos (registros y unidades). */
export const resumirMovimientos = (movimientos: MovimientoHistorial[]) => ({
  registros: movimientos.length,
  unidades: movimientos.reduce((acc, movimiento) => acc + obtenerUnidadesMovimiento(movimiento), 0),
});

/** Fecha y hora legible para el historial de movimientos. */
export const formatearFechaMovimiento = (isoString?: string): string => {
  if (!isoString) return 'Sin fecha';
  const fecha = new Date(isoString);
  if (Number.isNaN(fecha.getTime())) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(fecha);
};
