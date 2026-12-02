export type CategoriaProducto = 'Teléfonos' | 'Protectores' | 'Cargadores' | 'Auriculares' | 'Otros';

export interface Producto {
  id: string;
  sku: string;          // Código de barra o identificador único
  nombre: string;
  marca: string;
  categoria: CategoriaProducto;
  costoCompra: number;  // Costo de adquisición
  precioVenta: number;  // PVP cobrado
  stockActual: number;  // Cantidad física disponible
  stockMinimo: number;  // Umbral mínimo para alertas de reposición
  creadoEn?: string;
  ram?: string;         // Memoria RAM (opcional para teléfonos)
  almacenamiento?: string; // Almacenamiento interno (opcional para teléfonos)
}

export type MetodoPago = 'Efectivo' | 'Pago Móvil' | 'Transferencia' | 'Punto' | 'Zelle' | 'Binance';

// Representa cada artículo dentro de una venta multi-producto
export interface ItemVenta {
  productoId: string;
  nombreProducto: string;
  cantidadVendida: number;
  precioVentaFinal: number;      // Precio base personalizado o PVP
  gananciaNeta: number;          // Ganancia individual = (precio - costoCompra) * cantidad
  porcentajeIncremento?: number; // Incremento (%) aplicado al pagar en Bs
  precioConIncremento?: number;  // Precio unitario USD con incremento aplicado
}

export interface Venta {
  id: string;
  fecha: string;
  metodoPago: MetodoPago;
  anulada?: boolean;

  // Datos del cliente
  clienteId?: string;
  nombreCliente?: string;
  cedulaCliente?: string;
  telefonoCliente?: string;
  direccionCliente?: string;

  // ── Multi-producto (formato nuevo) ──
  items?: ItemVenta[];        // Array de artículos del carrito
  totalUSD?: number;          // Total calculado de la transacción (precio base sin incremento)
  gananciaNetaTotal?: number; // Suma de ganancias de todos los items

  // ── Incremento por pago en Bs (Punto, Pago Móvil, Transferencia) ──
  porcentajeIncremento?: number; // Porcentaje de incremento aplicado (ej. 30 = 30%)
  totalConIncremento?: number;   // Total en USD con incremento aplicado

  // ── Legacy (formato antiguo — retrocompatibilidad ventas históricas) ──
  productoId: string;
  nombreProducto: string;
  cantidadVendida: number;
  precioVentaFinal: number;
  gananciaNeta: number;
}

// ── Helpers de normalización (ambos formatos) ──

/** Detecta si la venta usa el formato multi-producto */
export const esVentaMultiProducto = (v: Venta): boolean =>
  Array.isArray(v.items) && v.items.length > 0;

/** Obtiene el total USD unificado (precio base sin incremento) */
export const obtenerTotalVenta = (v: Venta): number =>
  esVentaMultiProducto(v)
    ? (v.totalUSD ?? v.items!.reduce((acc, i) => acc + i.precioVentaFinal * i.cantidadVendida, 0))
    : (v.precioVentaFinal || 0) * (v.cantidadVendida || 1);

/** Métodos de pago que operan en bolívares y admiten incremento */
export const METODOS_BS: MetodoPago[] = ['Punto', 'Pago Móvil', 'Transferencia'];

/** Indica si el método de pago opera en bolívares */
export const esMetodoBs = (metodo: MetodoPago): boolean =>
  METODOS_BS.includes(metodo);

/** Calcula el precio unitario en USD aplicando un porcentaje de incremento */
export const calcularPrecioConIncremento = (
  precioBase: number,
  porcentajeIncremento: number = 0
): number => {
  if (!porcentajeIncremento || porcentajeIncremento <= 0) {
    return Math.round(precioBase * 100) / 100;
  }
  return Math.round(precioBase * (1 + porcentajeIncremento / 100) * 100) / 100;
};

/** Obtiene el total efectivo de la venta para caja (con incremento si aplica) */
export const obtenerTotalVentaParaCaja = (v: Venta): number => {
  if (v.totalConIncremento != null) return v.totalConIncremento;
  if (esVentaMultiProducto(v)) {
    return (
      Math.round(
        v.items!.reduce(
          (acc, i) => acc + (i.precioConIncremento ?? i.precioVentaFinal) * i.cantidadVendida,
          0
        ) * 100
      ) / 100
    );
  }
  return obtenerTotalVenta(v);
};

/** Obtiene la ganancia neta unificada (sobre el precio base) */
export const obtenerGananciaVenta = (v: Venta): number =>
  esVentaMultiProducto(v)
    ? (v.gananciaNetaTotal ?? v.items!.reduce((acc, i) => acc + i.gananciaNeta, 0))
    : (v.gananciaNeta || 0);

/** Obtiene el total realmente cobrado (base + incremento por pago en Bs) */
export const obtenerTotalVentaCobrada = (v: Venta): number =>
  obtenerTotalVentaParaCaja(v);

/** Obtiene el monto del incremento por pago en Bs (0 si no aplica) */
export const obtenerIncrementoVenta = (v: Venta): number => {
  const diferencia =
    Math.round((obtenerTotalVentaCobrada(v) - obtenerTotalVenta(v)) * 100) / 100;
  return diferencia > 0 ? diferencia : 0;
};

/** Obtiene la ganancia neta incluyendo el incremento por pago en Bs */
export const obtenerGananciaVentaConIncremento = (v: Venta): number =>
  Math.round((obtenerGananciaVenta(v) + obtenerIncrementoVenta(v)) * 100) / 100;

/** Obtiene la cantidad total de unidades vendidas */
export const obtenerCantidadTotal = (v: Venta): number =>
  esVentaMultiProducto(v)
    ? v.items!.reduce((acc, i) => acc + i.cantidadVendida, 0)
    : (v.cantidadVendida || 1);

/** Genera un resumen textual de los productos de la venta */
export const obtenerResumenProductos = (v: Venta): string => {
  if (!esVentaMultiProducto(v)) return v.nombreProducto;
  const nombres = v.items!.map(i => i.nombreProducto);
  if (nombres.length <= 2) return nombres.join(' + ');
  return `${nombres[0]} + ${nombres.length - 1} más`;
};

export interface Cliente {
  id: string;
  nombre: string;
  cedula?: string;
  telefono?: string;
  direccion?: string;
  creadoEn: string;     // ISO String de la primera compra registrada
  actualizadoEn: string; // ISO String de la última actualización de datos
}

export type CategoriaGasto = 'Alquiler' | 'Sueldos' | 'Servicios' | 'Publicidad' | 'Reparaciones' | 'Envíos' | 'Suministros' | 'Otros';

export interface GastoOperativo {
  id: string;
  descripcion: string;  // Descripción del gasto operativo
  monto: number;        // Egreso en USD
  categoria: CategoriaGasto;
  metodoPago: MetodoPago;  // Método del que sale el dinero (descuenta de la caja)
  fecha: string;        // ISO String
}

export type RolUsuario = 'admin' | 'operador';

export interface Usuario {
  uid: string;
  email: string;
  rol: RolUsuario;
  bloqueado: boolean;
  primerInicio: boolean;
  creadoEn: string;
}

export interface RetiroCaja {
  id: string;
  metodoPago: MetodoPago;
  monto: number;        // Salida en USD
  concepto?: string;    // Motivo del retiro
  fecha: string;        // ISO String
  registradoPor?: string;
  registradoPorEmail?: string;
}

export type MontosPorMetodo = Partial<Record<MetodoPago, number>>;

export interface CierreCaja {
  id: string;                    // Fecha del lunes de la semana (ISO)
  semanaInicio: string;          // Lunes 00:00:00
  semanaFin: string;             // Domingo 23:59:59.999
  montosVentas: MontosPorMetodo; // Ventas agrupadas por método
  montosRetiros: MontosPorMetodo;// Retiros agrupados por método
  montosGastos?: MontosPorMetodo;// Gastos agrupados por método (cierres anteriores a 2026-08-08 no lo tienen)
  saldoEsperado: MontosPorMetodo;// ventas - retiros - gastos por método
  arqueoReal: MontosPorMetodo;   // Monto contado físicamente por método
  diferencia: MontosPorMetodo;   // arqueoReal - saldoEsperado (puede ser negativo)
  totalVentas: number;
  totalRetiros: number;
  totalGastos?: number; // Total de gastos de la semana (cierres anteriores a 2026-08-08 no lo tienen)
  totalEsperado: number;
  totalArqueo: number;
  totalDiferencia: number;
  registradoPor?: string;
  registradoPorEmail?: string;
  fechaCierre: string;           // ISO String del momento del cierre
  observaciones?: string;
}
