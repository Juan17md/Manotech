'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useTienda } from '@/context/TiendaContext';
import { X, ShoppingCart, Search, Plus, Minus, Trash2, Percent } from 'lucide-react';
import Select from '@/components/shared/Select';
import { MetodoPago, Cliente, esMetodoBs, calcularPrecioConIncremento } from '@/types';
import { MensajeToast } from '@/components/shared/Toast';
import { construirResumenClientes, normalizarCedula, normalizarNombre } from '@/utils/clientes';
import SugerenciasCliente from '@/components/shared/SugerenciasCliente';

interface ItemCarrito {
  productoId: string;
  nombreProducto: string;
  cantidadVendida: number;
  precioVentaFinal: number;
  stockDisponible: number;
  precioSugerido: number;
}

type ModoPago = 'unico' | 'dividido';

interface PorcionPago {
  id: string;
  metodoPago: MetodoPago;
  montoUSD: number;
  porcentajeIncremento: number;
}

const OPCIONES_METODO_PAGO = [
  { value: 'Efectivo', label: 'Efectivo ($)' },
  { value: 'Punto', label: 'Punto de Venta (BS)' },
  { value: 'Pago Móvil', label: 'Pago Móvil' },
  { value: 'Transferencia', label: 'Transferencia Bancaria' },
  { value: 'Zelle', label: 'Zelle' },
  { value: 'Binance', label: 'Binance (USDT)' },
];

const FORMATO_BS = new Intl.NumberFormat('es-VE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const redondear = (valor: number): number => Math.round(valor * 100) / 100;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onNotify?: (mensaje: MensajeToast) => void;
}

export default function NuevaVentaModal({ isOpen, onClose, onNotify }: Props) {
  const { productos, registrarVenta, tasaBCV, clientes, ventas } = useTienda();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [activeTab, setActiveTab] = useState<'Telefonos' | 'Accesorios'>('Telefonos');

  // Carrito
  const [itemsCarrito, setItemsCarrito] = useState<ItemCarrito[]>([]);

  // Pago
  const [modoPago, setModoPago] = useState<ModoPago>('unico');
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('Efectivo');
  const [incrementoUnico, setIncrementoUnico] = useState(0);
  const [pagosDivididos, setPagosDivididos] = useState<PorcionPago[]>([
    { id: 'pago-0', metodoPago: 'Efectivo', montoUSD: 0, porcentajeIncremento: 0 },
  ]);
  const siguienteIdPago = useRef(1);

  // Datos del cliente
  const [nombreCliente, setNombreCliente] = useState('');
  const [cedulaCliente, setCedulaCliente] = useState('');
  const [telefonoCliente, setTelefonoCliente] = useState('');
  const [direccionCliente, setDireccionCliente] = useState('');
  const [campoSugerencias, setCampoSugerencias] = useState<'nombre' | 'cedula' | null>(null);

  const crearPorcion = (metodo: MetodoPago, montoUSD: number): PorcionPago => ({
    id: `pago-${siguienteIdPago.current++}`,
    metodoPago: metodo,
    montoUSD,
    porcentajeIncremento: 0,
  });

  // Bloquear scroll de la página de fondo cuando el modal está activo
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const productosDisponibles = useMemo(() => {
    return productos.filter(p => {
      const hasStock = p.stockActual > 0;
      const matchSearch = p.nombre.toLowerCase().includes(busqueda.toLowerCase());
      const isTelefono = p.categoria === 'Teléfonos';
      const matchTab = activeTab === 'Telefonos' ? isTelefono : !isTelefono;

      // Descontar del stock visual lo que ya está en el carrito
      const enCarrito = itemsCarrito.find(i => i.productoId === p.id);
      const stockRestante = hasStock ? p.stockActual - (enCarrito?.cantidadVendida || 0) : 0;

      return stockRestante > 0 && matchSearch && matchTab;
    });
  }, [productos, busqueda, activeTab, itemsCarrito]);

  // Cartera disponible para autocompletar: clientes registrados + históricos.
  const clientesDisponibles = useMemo(
    () => construirResumenClientes(clientes, ventas).map(resumen => resumen.cliente),
    [clientes, ventas]
  );

  const clientesSugeridos = useMemo(() => {
    if (!campoSugerencias) return [];

    const texto = (campoSugerencias === 'nombre' ? nombreCliente : cedulaCliente).trim();
    if (texto.length < 2) return [];

    const nombreBuscado = normalizarNombre(texto);
    const cedulaBuscada = normalizarCedula(texto);

    return clientesDisponibles
      .filter(cliente => {
        const coincideNombre =
          nombreBuscado.length > 0 && normalizarNombre(cliente.nombre).includes(nombreBuscado);
        const coincideCedula =
          cedulaBuscada.length > 0 && normalizarCedula(cliente.cedula).includes(cedulaBuscada);
        return coincideNombre || coincideCedula;
      })
      .slice(0, 6);
  }, [campoSugerencias, nombreCliente, cedulaCliente, clientesDisponibles]);

  const totalUSD = useMemo(
    () =>
      redondear(
        itemsCarrito.reduce(
          (acc, item) => acc + item.precioVentaFinal * item.cantidadVendida,
          0
        )
      ),
    [itemsCarrito]
  );

  // Cuando el pago dividido arranca con una sola porción en cero, se sincroniza con el total
  // desde `cambiarModoPago` para evitar setState dentro de un efecto.

  const pagosActuales: PorcionPago[] =
    modoPago === 'unico'
      ? [
          {
            id: 'pago-unico',
            metodoPago,
            montoUSD: totalUSD,
            porcentajeIncremento: esMetodoBs(metodoPago) ? incrementoUnico : 0,
          },
        ]
      : pagosDivididos;

  const totalConIncremento = redondear(
    pagosActuales.reduce(
      (acc, pago) =>
        acc +
        calcularPrecioConIncremento(
          pago.montoUSD,
          esMetodoBs(pago.metodoPago) ? pago.porcentajeIncremento : 0
        ),
      0
    )
  );

  const totalIncremento = redondear(totalConIncremento - totalUSD);
  const sumaPagos = redondear(pagosDivididos.reduce((acc, pago) => acc + pago.montoUSD, 0));
  const restante = redondear(totalUSD - sumaPagos);
  const hayPagoBs = pagosActuales.some(pago => esMetodoBs(pago.metodoPago));
  const tasaDisponible = tasaBCV != null && tasaBCV > 0;

  const totalBsPorciones =
    tasaDisponible
      ? redondear(
          pagosActuales
            .filter(pago => esMetodoBs(pago.metodoPago))
            .reduce(
              (acc, pago) =>
                acc + calcularPrecioConIncremento(pago.montoUSD, pago.porcentajeIncremento),
              0
            ) * tasaBCV
        )
      : 0;

  const cuadreValido = modoPago === 'unico' || Math.abs(restante) <= 0.01;
  const porcionesValidas = pagosActuales.every(pago => pago.montoUSD > 0);
  const puedeRegistrar =
    itemsCarrito.length > 0 &&
    cuadreValido &&
    porcionesValidas &&
    (!hayPagoBs || tasaDisponible) &&
    !isSubmitting;

  const agregarAlCarrito = (productoId: string) => {
    const producto = productos.find(p => p.id === productoId);
    if (!producto) return;

    setItemsCarrito(prev => {
      const existente = prev.find(i => i.productoId === productoId);
      if (existente) {
        if (existente.cantidadVendida >= producto.stockActual) return prev;
        return prev.map(i =>
          i.productoId === productoId
            ? { ...i, cantidadVendida: i.cantidadVendida + 1 }
            : i
        );
      }
      return [
        ...prev,
        {
          productoId: producto.id,
          nombreProducto: producto.nombre,
          cantidadVendida: 1,
          precioVentaFinal: producto.precioVenta,
          stockDisponible: producto.stockActual,
          precioSugerido: producto.precioVenta,
        },
      ];
    });
  };

  const actualizarCantidad = (productoId: string, nuevaCantidad: number) => {
    setItemsCarrito(prev =>
      prev.map(i =>
        i.productoId === productoId
          ? { ...i, cantidadVendida: Math.max(1, Math.min(nuevaCantidad, i.stockDisponible)) }
          : i
      )
    );
  };

  const actualizarPrecio = (productoId: string, nuevoPrecio: string) => {
    setItemsCarrito(prev =>
      prev.map(i =>
        i.productoId === productoId
          ? { ...i, precioVentaFinal: nuevoPrecio === '' ? 0 : Number(nuevoPrecio) }
          : i
      )
    );
  };

  const cambiarMetodoPago = (nuevoMetodo: MetodoPago) => {
    setMetodoPago(nuevoMetodo);
    if (!esMetodoBs(nuevoMetodo)) setIncrementoUnico(0);
  };

  const cambiarModoPago = (nuevoModo: ModoPago) => {
    setModoPago(nuevoModo);
    if (nuevoModo === 'dividido' && pagosDivididos.length === 1 && pagosDivididos[0].montoUSD === 0) {
      setPagosDivididos([crearPorcion(metodoPago, totalUSD)]);
    }
  };

  const actualizarPorcion = (id: string, cambios: Partial<PorcionPago>) => {
    setPagosDivididos(prev =>
      prev.map(pago => (pago.id === id ? { ...pago, ...cambios } : pago))
    );
  };

  const cambiarMetodoPorcion = (id: string, nuevoMetodo: MetodoPago) => {
    actualizarPorcion(id, {
      metodoPago: nuevoMetodo,
      ...(esMetodoBs(nuevoMetodo) ? {} : { porcentajeIncremento: 0 }),
    });
  };

  const agregarPorcion = () => {
    if (pagosDivididos.length >= 6) {
      onNotify?.({ title: 'Máximo 6 porciones de pago', type: 'error' });
      return;
    }
    const restanteActual = Math.max(0, redondear(totalUSD - sumaPagos));
    setPagosDivididos(prev => [...prev, crearPorcion('Efectivo', restanteActual)]);
  };

  const eliminarPorcion = (id: string) => {
    setPagosDivididos(prev =>
      prev.length > 1 ? prev.filter(pago => pago.id !== id) : prev
    );
  };

  const limpiarCarrito = () => {
    setItemsCarrito([]);
    setPagosDivididos([
      { id: 'pago-0', metodoPago: 'Efectivo', montoUSD: 0, porcentajeIncremento: 0 },
    ]);
  };

  const eliminarDelCarrito = (productoId: string) => {
    setItemsCarrito(prev => prev.filter(i => i.productoId !== productoId));
  };

  const seleccionarCliente = (cliente: Cliente) => {
    setNombreCliente(cliente.nombre);
    setCedulaCliente(cliente.cedula || '');
    setTelefonoCliente(cliente.telefono || '');
    setDireccionCliente(cliente.direccion || '');
    setCampoSugerencias(null);
  };

  const handleNombreClienteChange = (valor: string) => {
    setNombreCliente(valor);
    setCampoSugerencias('nombre');

    const nombreBuscado = normalizarNombre(valor);
    if (nombreBuscado.length < 3) return;

    // Autocompletado inmediato cuando el nombre coincide exactamente.
    const exacto = clientesDisponibles.find(
      cliente => normalizarNombre(cliente.nombre) === nombreBuscado
    );

    if (exacto) {
      setCedulaCliente(exacto.cedula || '');
      setTelefonoCliente(exacto.telefono || '');
      setDireccionCliente(exacto.direccion || '');
    }
  };

  const handleCedulaClienteChange = (valor: string) => {
    setCedulaCliente(valor);
    setCampoSugerencias('cedula');

    const cedulaBuscada = normalizarCedula(valor);
    if (cedulaBuscada.length < 3) return;

    // La cédula es el identificador principal: al coincidir, se completa todo.
    const exacto = clientesDisponibles.find(
      cliente => normalizarCedula(cliente.cedula) === cedulaBuscada
    );

    if (exacto) {
      setNombreCliente(exacto.nombre);
      setTelefonoCliente(exacto.telefono || '');
      setDireccionCliente(exacto.direccion || '');
    }
  };

  const resetearFormulario = () => {
    setItemsCarrito([]);
    setBusqueda('');
    setModoPago('unico');
    setMetodoPago('Efectivo');
    setIncrementoUnico(0);
    setPagosDivididos([
      { id: 'pago-0', metodoPago: 'Efectivo', montoUSD: 0, porcentajeIncremento: 0 },
    ]);
    siguienteIdPago.current = 1;
    setNombreCliente('');
    setCedulaCliente('');
    setTelefonoCliente('');
    setDireccionCliente('');
    setCampoSugerencias(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (itemsCarrito.length === 0) return;

    if (modoPago === 'dividido' && Math.abs(restante) > 0.01) {
      onNotify?.({
        title: `Faltan $${restante.toFixed(2)} por asignar en los pagos`,
        type: 'error',
      });
      return;
    }

    if (hayPagoBs && !tasaDisponible) {
      onNotify?.({ title: 'No hay tasa BCV disponible para pagos en Bs', type: 'error' });
      return;
    }

    setIsSubmitting(true);
    try {
      const pagosParaEnviar =
        modoPago === 'unico'
          ? [
              {
                metodoPago,
                montoUSD: totalUSD,
                ...(esMetodoBs(metodoPago) &&
                  incrementoUnico > 0 && { porcentajeIncremento: incrementoUnico }),
              },
            ]
          : pagosDivididos.map(pago => ({
              metodoPago: pago.metodoPago,
              montoUSD: pago.montoUSD,
              ...(esMetodoBs(pago.metodoPago) &&
                pago.porcentajeIncremento > 0 && {
                  porcentajeIncremento: pago.porcentajeIncremento,
                }),
            }));

      await registrarVenta({
        items: itemsCarrito.map(i => ({
          productoId: i.productoId,
          nombreProducto: i.nombreProducto,
          cantidadVendida: i.cantidadVendida,
          precioVentaFinal: i.precioVentaFinal,
        })),
        pagos: pagosParaEnviar,
        tasaBCV: hayPagoBs && tasaBCV ? tasaBCV : undefined,
        nombreCliente: nombreCliente.trim() || undefined,
        cedulaCliente: cedulaCliente.trim() || undefined,
        telefonoCliente: telefonoCliente.trim() || undefined,
        direccionCliente: direccionCliente.trim() || undefined,
      });

      resetearFormulario();
      onClose();
      onNotify?.({ title: 'Venta registrada con éxito', type: 'success' });
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'Error al registrar la venta';
      onNotify?.({ title: mensaje, type: 'error' });
      if (!onNotify) alert(mensaje);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const resumenTotalCard = (
    <div className="p-4 rounded-xl border border-exito/30 bg-exito/5 flex flex-col gap-2">
      <div className="flex justify-between items-center">
        <p className="text-sm text-texto-primario font-medium">Total a Cobrar:</p>
        <p className="font-cifras text-2xl font-bold text-exito">
          ${totalConIncremento.toFixed(2)}
        </p>
      </div>
      {totalIncremento > 0 && (
        <>
          <div className="flex justify-between items-center border-t border-exito/10 pt-2 text-xs">
            <p className="text-texto-secundario">Precio base (sin incremento):</p>
            <p className="font-cifras font-bold text-texto-secundario">
              ${totalUSD.toFixed(2)}
            </p>
          </div>
          <div className="flex justify-between items-center text-xs">
            <p className="text-acento-aviso font-medium">Incremento aplicado:</p>
            <p className="font-cifras font-bold text-acento-aviso">
              +${totalIncremento.toFixed(2)}
            </p>
          </div>
        </>
      )}
      {totalBsPorciones > 0 && tasaBCV && (
        <div className="flex justify-between items-center border-t border-exito/10 pt-2 text-xs">
          <p className="text-texto-secundario">Porciones en Bolívares:</p>
          <p className="font-cifras font-bold text-texto-primario">
            Bs. {FORMATO_BS.format(totalBsPorciones)}
          </p>
        </div>
      )}
      {modoPago === 'dividido' && Math.abs(restante) > 0.01 && (
        <div className="flex justify-between items-center border-t border-exito/10 pt-2 text-xs">
          <p className="text-acento-aviso font-medium">Restante por asignar:</p>
          <p className="font-cifras font-bold text-acento-aviso">
            ${restante.toFixed(2)}
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div role="dialog" aria-modal="true" aria-label="Nueva venta" className="fixed inset-0 z-[70] flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-superficie w-full sm:max-w-[95dvw] 2xl:max-w-[1720px] rounded-t-3xl md:rounded-3xl border border-[var(--glass-border)] shadow-[var(--glass-shadow)] overflow-hidden flex flex-col max-h-[96dvh] md:max-h-[94vh] h-[95dvh] md:h-auto">

        {/* Header */}
        <div className="p-5 md:p-6 border-b border-[var(--glass-border)] flex justify-between items-center bg-[var(--glass-bg)]">
          <div className="flex items-center gap-3 text-exito">
            <ShoppingCart size={24} />
            <h2 className="font-titulos text-xl font-bold">Nueva Venta</h2>
            {itemsCarrito.length > 0 && (
              <span className="bg-exito text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                {itemsCarrito.length} {itemsCarrito.length === 1 ? 'artículo' : 'artículos'}
              </span>
            )}
          </div>
          <button onClick={() => { resetearFormulario(); onClose(); }} aria-label="Cerrar modal de nueva venta" className="p-2 rounded-full hover:bg-superficie-hover text-texto-secundario transition-colors">
            <X size={24} />
          </button>
        </div>

        {/* Contenido: 2 columnas asimétricas en desktop (5 vs 7 en md/lg, 4 vs 8 en xl+), apilado en móvil */}
        <div className="overflow-y-auto p-5 md:p-6 pb-[calc(2rem+env(safe-area-inset-bottom))] md:pb-6">
          <form id="ventaForm" onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6">

            {/* ===== COLUMNA IZQUIERDA: Datos del Cliente + Pago ===== */}
            <div className="space-y-4 md:col-span-5 xl:col-span-4 order-1 md:order-1">
              <p className="text-xs font-bold text-texto-secundario uppercase tracking-wider">Información del Cliente</p>
              <p className="text-[11px] text-texto-secundario -mt-2">
                Escribe el nombre o la cédula para autocompletar los datos de un cliente registrado.
              </p>

              <div className="space-y-3 p-4 rounded-2xl border border-borde-sutil/70 bg-fondo-principal/40 backdrop-blur-md">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1 relative">
                    <label className="text-[11px] font-medium text-texto-secundario">Cédula / RIF</label>
                    <input
                      type="text"
                      value={cedulaCliente}
                      onChange={e => handleCedulaClienteChange(e.target.value)}
                      onFocus={() => setCampoSugerencias('cedula')}
                      onBlur={() => {
                        window.setTimeout(() => {
                          setCampoSugerencias(actual => (actual === 'cedula' ? null : actual));
                        }, 150);
                      }}
                      autoComplete="off"
                      placeholder="Ej. V-12345678"
                      className="w-full bg-fondo-principal/60 border border-borde-sutil rounded-xl px-3 py-2 text-sm text-texto-primario focus:outline-none focus:border-exito transition-all min-h-[40px]"
                    />
                    <SugerenciasCliente
                      clientes={clientesSugeridos}
                      visible={campoSugerencias === 'cedula'}
                      onSeleccionar={seleccionarCliente}
                    />
                  </div>
                  <div className="space-y-1 relative">
                    <label className="text-[11px] font-medium text-texto-secundario">Nombre Completo</label>
                    <input
                      type="text"
                      value={nombreCliente}
                      onChange={e => handleNombreClienteChange(e.target.value)}
                      onFocus={() => setCampoSugerencias('nombre')}
                      onBlur={() => {
                        window.setTimeout(() => {
                          setCampoSugerencias(actual => (actual === 'nombre' ? null : actual));
                        }, 150);
                      }}
                      autoComplete="off"
                      placeholder="Ej. Juan Pérez"
                      className="w-full bg-fondo-principal/60 border border-borde-sutil rounded-xl px-3 py-2 text-sm text-texto-primario focus:outline-none focus:border-exito transition-all min-h-[40px]"
                    />
                    <SugerenciasCliente
                      clientes={clientesSugeridos}
                      visible={campoSugerencias === 'nombre'}
                      onSeleccionar={seleccionarCliente}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-texto-secundario">Teléfono</label>
                    <input
                      type="tel"
                      value={telefonoCliente}
                      onChange={e => setTelefonoCliente(e.target.value)}
                      placeholder="Ej. 0412-1234567"
                      className="w-full bg-fondo-principal/60 border border-borde-sutil rounded-xl px-3 py-2 text-sm text-texto-primario focus:outline-none focus:border-exito transition-all min-h-[40px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-texto-secundario">Dirección</label>
                    <input
                      type="text"
                      value={direccionCliente}
                      onChange={e => setDireccionCliente(e.target.value)}
                      placeholder="Ej. Av. Bolívar local 5"
                      className="w-full bg-fondo-principal/60 border border-borde-sutil rounded-xl px-3 py-2 text-sm text-texto-primario focus:outline-none focus:border-exito transition-all min-h-[40px]"
                    />
                  </div>
                </div>
              </div>

              {/* Método de pago */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-texto-secundario uppercase tracking-wider">Pago</label>

                <div className="p-1 bg-fondo-principal rounded-xl flex border border-borde-sutil/70">
                  <button
                    type="button"
                    onClick={() => cambiarModoPago('unico')}
                    className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${
                      modoPago === 'unico'
                        ? 'bg-acento-tenue text-texto-primario shadow-sm'
                        : 'text-texto-secundario hover:text-texto-primario hover:bg-superficie-hover'
                    }`}
                  >
                    Pago único
                  </button>
                  <button
                    type="button"
                    onClick={() => cambiarModoPago('dividido')}
                    className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${
                      modoPago === 'dividido'
                        ? 'bg-acento-tenue text-texto-primario shadow-sm'
                        : 'text-texto-secundario hover:text-texto-primario hover:bg-superficie-hover'
                    }`}
                  >
                    Pago dividido
                  </button>
                </div>

                {modoPago === 'unico' ? (
                  <div className="space-y-2">
                    <Select
                      value={metodoPago}
                      onChange={v => cambiarMetodoPago(v as MetodoPago)}
                      options={OPCIONES_METODO_PAGO}
                      accentColor="emerald"
                    />
                    {esMetodoBs(metodoPago) && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-texto-secundario">Incremento (%)</label>
                        <div className="relative">
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.1"
                            min="0"
                            aria-label="Incremento del pago en bolívares"
                            value={incrementoUnico || ''}
                            onFocus={e => e.target.select()}
                            onChange={e => {
                              const valor = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value));
                              if (!Number.isNaN(valor)) setIncrementoUnico(valor);
                            }}
                            className="w-full bg-fondo-principal/60 border border-acento-aviso/40 rounded-xl pl-3 pr-8 py-2 text-sm font-cifras font-bold text-texto-primario focus:outline-none focus:border-acento-aviso text-right min-h-[40px]"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-acento-aviso pointer-events-none">%</span>
                        </div>
                      </div>
                    )}
                    <p className="text-[11px] text-acento-aviso font-medium flex items-center gap-1.5 pt-1 animate-in fade-in duration-200">
                      <Percent size={12} className="shrink-0" />
                      {esMetodoBs(metodoPago)
                        ? 'El incremento se aplica solo a esta porción pagada en Bs.'
                        : 'Los pagos en dólares no llevan incremento.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {pagosDivididos.map((pago, idx) => (
                      <div key={pago.id} className="p-3 rounded-xl border border-borde-sutil/70 bg-fondo-principal/40 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] font-bold text-texto-secundario uppercase tracking-wider">Porción {idx + 1}</p>
                          <button
                            type="button"
                            onClick={() => eliminarPorcion(pago.id)}
                            disabled={pagosDivididos.length <= 1}
                            className="p-1 rounded-md text-peligro hover:bg-peligro/10 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                            title="Eliminar porción"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <Select
                            value={pago.metodoPago}
                            onChange={v => cambiarMetodoPorcion(pago.id, v as MetodoPago)}
                            options={OPCIONES_METODO_PAGO}
                            accentColor="emerald"
                          />
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-texto-secundario pointer-events-none">$</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.01"
                              min="0"
                              aria-label={`Monto de la porción ${idx + 1}`}
                              value={pago.montoUSD || ''}
                              onChange={e => {
                                const valor = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value));
                                if (!Number.isNaN(valor)) actualizarPorcion(pago.id, { montoUSD: valor });
                              }}
                              className="w-full bg-fondo-principal/60 border border-borde-sutil rounded-xl pl-7 pr-3 py-2 text-sm font-cifras font-bold text-texto-primario focus:outline-none focus:border-exito text-right min-h-[40px]"
                            />
                          </div>
                        </div>
                        {esMetodoBs(pago.metodoPago) && (
                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.1"
                                min="0"
                                aria-label={`Incremento de la porción ${idx + 1}`}
                                value={pago.porcentajeIncremento || ''}
                                onFocus={e => e.target.select()}
                                onChange={e => {
                                  const valor = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value));
                                  if (!Number.isNaN(valor)) actualizarPorcion(pago.id, { porcentajeIncremento: valor });
                                }}
                                className="w-full bg-fondo-principal/60 border border-acento-aviso/40 rounded-xl pl-3 pr-8 py-2 text-sm font-cifras font-bold text-texto-primario focus:outline-none focus:border-acento-aviso text-right min-h-[40px]"
                              />
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-acento-aviso pointer-events-none">%</span>
                            </div>
                            {tasaDisponible && (
                              <p className="text-[11px] font-cifras text-texto-secundario whitespace-nowrap">
                                Bs. {FORMATO_BS.format(calcularPrecioConIncremento(pago.montoUSD, pago.porcentajeIncremento) * tasaBCV)}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={agregarPorcion}
                      disabled={pagosDivididos.length >= 6}
                      className="w-full py-2 rounded-xl border border-dashed border-borde-sutil text-xs font-bold text-texto-secundario hover:text-texto-primario hover:border-exito/40 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40"
                    >
                      <Plus size={14} />
                      Agregar método de pago
                    </button>

                    <div className="flex items-center justify-between gap-2 px-1 text-[11px]">
                      <span className="text-texto-secundario">
                        Total base: <b className="font-cifras text-texto-primario">${totalUSD.toFixed(2)}</b>
                      </span>
                      <span className={Math.abs(restante) <= 0.01 ? 'text-exito font-bold' : 'text-acento-aviso font-bold'}>
                        Restante: ${restante.toFixed(2)}
                      </span>
                    </div>

                    {hayPagoBs && !tasaDisponible && (
                      <p className="text-[11px] text-peligro font-medium">
                        No hay tasa BCV disponible. No se pueden registrar pagos en Bs.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Resumen Total (visible siempre en columna izquierda en desktop) */}
              <div className="hidden md:block">
                {resumenTotalCard}
              </div>
            </div>

            {/* ===== COLUMNA DERECHA: Productos + Carrito (MÁS ANCHO) ===== */}
            <div className="space-y-4 md:col-span-7 xl:col-span-8 order-2 md:order-2">

              {/* Selector de productos */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-texto-secundario uppercase tracking-wider">Agregar Productos</p>

                {/* Tabs Teléfonos / Accesorios */}
                <div className="p-1 bg-fondo-principal rounded-xl flex border border-borde-sutil/70">
                  <button
                    type="button"
                    onClick={() => setActiveTab('Telefonos')}
                    className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${
                      activeTab === 'Telefonos'
                        ? 'bg-acento-tenue text-texto-primario shadow-sm'
                        : 'text-texto-secundario hover:text-texto-primario hover:bg-superficie-hover'
                    }`}
                  >
                    Teléfonos
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('Accesorios')}
                    className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${
                      activeTab === 'Accesorios'
                        ? 'bg-acento-tenue text-texto-primario shadow-sm'
                        : 'text-texto-secundario hover:text-texto-primario hover:bg-superficie-hover'
                    }`}
                  >
                    Accesorios
                  </button>
                </div>

                {/* Buscador */}
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-3 text-texto-secundario" />
                  <input
                    type="text"
                    placeholder={activeTab === 'Telefonos' ? "Buscar teléfono por nombre..." : "Buscar accesorio..."}
                    value={busqueda}
                    onChange={e => setBusqueda(e.target.value)}
                    className="w-full bg-fondo-principal border border-borde-sutil rounded-xl pl-9 pr-4 py-2.5 text-sm text-texto-primario focus:border-exito focus:outline-none transition-colors"
                  />
                </div>

                {/* Lista simplificada de productos disponibles */}
                <div className="max-h-56 md:max-h-60 overflow-y-auto space-y-1.5 bg-fondo-principal rounded-xl p-1.5 border border-borde-sutil/70">
                  {productosDisponibles.slice(0, 20).map(p => {
                    const enCarrito = itemsCarrito.find(i => i.productoId === p.id);
                    const stockRestante = p.stockActual - (enCarrito?.cantidadVendida || 0);
                    return (
                      <div
                        key={p.id}
                        onClick={() => agregarAlCarrito(p.id)}
                        className="px-3.5 py-2.5 hover:bg-exito/10 rounded-lg cursor-pointer flex items-center justify-between gap-2 transition-colors border border-transparent hover:border-exito/20 text-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-bold text-texto-primario truncate">{p.nombre}</span>
                          <span className="px-2 py-0.5 rounded bg-superficie-hover text-texto-secundario text-xs font-medium whitespace-nowrap">
                            Stock: {stockRestante}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="font-cifras font-bold text-exito text-sm sm:text-base">
                            ${p.precioVenta.toFixed(2)}
                          </span>
                          <div className="w-6 h-6 rounded-md bg-exito/20 text-exito flex items-center justify-center">
                            <Plus size={14} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {productosDisponibles.length === 0 && (
                    <p className="p-3 text-xs text-center text-texto-secundario">No hay stock disponible.</p>
                  )}
                </div>
              </div>

              {/* Carrito de productos */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-texto-secundario uppercase tracking-wider">
                    Carrito ({itemsCarrito.length} {itemsCarrito.length === 1 ? 'artículo' : 'artículos'})
                  </p>
                  {itemsCarrito.length > 0 && (
                    <button
                      type="button"
                      onClick={limpiarCarrito}
                      className="text-xs text-peligro hover:text-peligro/80 hover:underline flex items-center gap-1 cursor-pointer font-bold transition-colors"
                    >
                      <Trash2 size={13} />
                      Vaciar Carrito
                    </button>
                  )}
                </div>

                {itemsCarrito.length === 0 ? (
                  <div className="p-8 rounded-xl border border-dashed border-borde-sutil text-center">
                    <ShoppingCart size={32} className="mx-auto text-texto-secundario/40 mb-2" />
                    <p className="text-sm font-medium text-texto-secundario">Agrega productos al carrito para continuar.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-borde-sutil bg-fondo-principal/60 max-h-72 md:max-h-80 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-borde-sutil bg-superficie-hover text-xs uppercase font-bold text-texto-secundario tracking-wider">
                          <th className="p-3">Producto</th>
                          <th className="p-3 text-center w-28">Cant.</th>
                          <th className="p-3 w-24 text-right">Precio ($)</th>
                          <th className="p-3 text-right w-28">Subtotal</th>
                          <th className="p-3 text-center w-12"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-borde-sutil/70">
                        {itemsCarrito.map(item => {
                          const subtotalBase = redondear(item.precioVentaFinal * item.cantidadVendida);

                          return (
                            <tr key={item.productoId} className="hover:bg-superficie-hover transition-colors">
                              {/* Producto */}
                              <td className="p-3 min-w-0">
                                <p className="font-bold text-texto-primario truncate max-w-[160px] sm:max-w-[220px] xl:max-w-[340px] text-sm">{item.nombreProducto}</p>
                                <p className="text-xs text-texto-secundario mt-0.5">PVP: ${item.precioSugerido.toFixed(2)}</p>
                              </td>

                              {/* Cantidad (- 1 +) */}
                              <td className="p-3 text-center">
                                <div className="inline-flex items-center gap-1.5 bg-superficie-hover rounded-lg p-1">
                                  <button
                                    type="button"
                                    onClick={() => actualizarCantidad(item.productoId, item.cantidadVendida - 1)}
                                    disabled={item.cantidadVendida <= 1}
                                    className="w-6 h-6 rounded flex items-center justify-center hover:bg-superficie-hover text-texto-secundario disabled:opacity-30 transition-colors"
                                  >
                                    <Minus size={12} />
                                  </button>
                                  <span className="font-cifras font-bold text-sm text-texto-primario w-6 text-center">
                                    {item.cantidadVendida}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => actualizarCantidad(item.productoId, item.cantidadVendida + 1)}
                                    disabled={item.cantidadVendida >= item.stockDisponible}
                                    className="w-6 h-6 rounded flex items-center justify-center hover:bg-superficie-hover text-texto-secundario disabled:opacity-30 transition-colors"
                                  >
                                    <Plus size={12} />
                                  </button>
                                </div>
                              </td>

                              {/* Precio unitario editable */}
                              <td className="p-3">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={item.precioVentaFinal || ''}
                                  onChange={e => actualizarPrecio(item.productoId, e.target.value)}
                                  placeholder={`$${item.precioSugerido.toFixed(2)}`}
                                  className="w-full min-w-[76px] bg-fondo-principal border border-borde-sutil rounded-md px-2.5 py-1.5 text-sm font-cifras font-bold text-texto-primario focus:outline-none focus:border-exito text-right"
                                />
                              </td>

                              {/* Subtotal */}
                              <td className="p-3 text-right whitespace-nowrap">
                                <p className="font-cifras font-bold text-exito text-sm sm:text-base">
                                  ${subtotalBase.toFixed(2)}
                                </p>
                              </td>

                              {/* Eliminar */}
                              <td className="p-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => eliminarDelCarrito(item.productoId)}
                                  className="p-1.5 rounded-lg bg-peligro/10 hover:bg-peligro/20 text-peligro transition-colors"
                                  title="Eliminar del carrito"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Resumen Total (visible en móvil) */}
              <div className="md:hidden">
                {resumenTotalCard}
              </div>
            </div>

          </form>
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-[var(--glass-border)] bg-[var(--glass-bg)] flex gap-3 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-5">
          <button type="button" onClick={() => { resetearFormulario(); onClose(); }} disabled={isSubmitting} className="flex-1 px-6 py-3 rounded-xl font-medium text-texto-primario bg-[var(--glass-bg)] hover:bg-[var(--glass-border)] border border-[var(--glass-border)] transition-colors">
            Cancelar
          </button>
          <button type="submit" form="ventaForm" disabled={!puedeRegistrar} className="flex-[2] px-8 py-3 rounded-xl font-bold bg-exito text-white shadow-lg shadow-exito/20 hover:-translate-y-0.5 hover:shadow-exito/40 active:scale-95 transition-all disabled:opacity-50 disabled:hover:translate-y-0 flex items-center justify-center gap-2">
            <ShoppingCart size={20} />
            {isSubmitting ? 'Procesando...' : `Registrar Venta ($${totalConIncremento.toFixed(2)})`}
          </button>
        </div>

      </div>
    </div>
  );
}
