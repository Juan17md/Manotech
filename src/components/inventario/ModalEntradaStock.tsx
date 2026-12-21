'use client';

import { useEffect, useMemo, useState } from 'react';
import { Producto, TipoMovimientoInventario } from '@/types';
import { useTienda } from '@/context/TiendaContext';
import { MensajeToast } from '@/components/shared/Toast';
import { AlertTriangle, PackageMinus, PackagePlus, Plus, Search, Trash2, X } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  tipo?: TipoMovimientoInventario;
  productoInicial?: Producto | null;
  onNotify?: (mensaje: MensajeToast) => void;
}

interface LineaMovimiento {
  productoId: string;
  cantidad: string;
}

const MAX_SUGERENCIAS = 6;

/**
 * Modal para registrar una entrada de mercancía por lote (varios productos)
 * o una salida manual del inventario, sin editar el producto.
 */
export default function ModalEntradaStock({
  isOpen,
  onClose,
  tipo = 'entrada',
  productoInicial = null,
  onNotify,
}: Props) {
  const { productos, registrarEntradaStock, registrarSalidaStock } = useTienda();
  const [lineas, setLineas] = useState<LineaMovimiento[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [motivo, setMotivo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reinicio del formulario al abrir o cambiar de producto inicial (patrón de render).
  const claveFormulario = `${isOpen}|${tipo}|${productoInicial?.id ?? ''}`;
  const [claveRender, setClaveRender] = useState(claveFormulario);

  if (claveFormulario !== claveRender) {
    setClaveRender(claveFormulario);
    setLineas(productoInicial ? [{ productoId: productoInicial.id, cantidad: '1' }] : []);
    setBusqueda('');
    setMotivo('');
  }

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const productosPorId = useMemo(() => new Map(productos.map(p => [p.id, p])), [productos]);

  const lineasConProducto = lineas
    .map(linea => ({ ...linea, producto: productosPorId.get(linea.productoId) }))
    .filter((linea): linea is LineaMovimiento & { producto: Producto } => Boolean(linea.producto));

  const sugerencias = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    if (!termino) return [];

    const idsEnLineas = new Set(lineas.map(linea => linea.productoId));
    return productos
      .filter(
        producto =>
          !idsEnLineas.has(producto.id) &&
          (producto.nombre.toLowerCase().includes(termino) ||
            producto.sku.toLowerCase().includes(termino) ||
            producto.marca.toLowerCase().includes(termino))
      )
      .slice(0, MAX_SUGERENCIAS);
  }, [busqueda, productos, lineas]);

  if (!isOpen) return null;

  const esEntrada = tipo === 'entrada';

  const agregarProducto = (producto: Producto) => {
    setLineas(previas => {
      const existente = previas.find(linea => linea.productoId === producto.id);
      if (existente) {
        return previas.map(linea =>
          linea.productoId === producto.id
            ? { ...linea, cantidad: String((Number(linea.cantidad) || 0) + 1) }
            : linea
        );
      }
      return [...previas, { productoId: producto.id, cantidad: '1' }];
    });
    setBusqueda('');
  };

  const cambiarCantidad = (productoId: string, valor: string) => {
    setLineas(previas =>
      previas.map(linea => (linea.productoId === productoId ? { ...linea, cantidad: valor } : linea))
    );
  };

  const quitarLinea = (productoId: string) => {
    setLineas(previas => previas.filter(linea => linea.productoId !== productoId));
  };

  const hayLineasInvalidas = lineasConProducto.some(linea => {
    const cantidad = Number(linea.cantidad);
    return !Number.isInteger(cantidad) || cantidad <= 0;
  });

  const hayExcesoStock =
    !esEntrada &&
    lineasConProducto.some(linea => Number(linea.cantidad) > linea.producto.stockActual);

  const puedeEnviar = lineasConProducto.length > 0 && !hayLineasInvalidas && !hayExcesoStock;

  const stockResultante = (producto: Producto, cantidad: string): number => {
    const valor = Number(cantidad);
    if (!Number.isFinite(valor) || valor <= 0) return producto.stockActual;
    return esEntrada ? producto.stockActual + valor : producto.stockActual - valor;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!puedeEnviar) return;

    setIsSubmitting(true);
    try {
      const payload = {
        items: lineasConProducto.map(({ producto, cantidad }) => ({
          productoId: producto.id,
          nombreProducto: producto.nombre,
          sku: producto.sku,
          cantidad: Number(cantidad),
        })),
        ...(!esEntrada && motivo.trim() && { motivo: motivo.trim() }),
      };

      if (esEntrada) {
        await registrarEntradaStock(payload);
        onNotify?.({ title: 'Entrada registrada exitosamente', type: 'success' });
      } else {
        await registrarSalidaStock(payload);
        onNotify?.({ title: 'Salida registrada exitosamente', type: 'success' });
      }
      onClose();
    } catch (error) {
      onNotify?.({
        title: error instanceof Error ? error.message : 'Error al registrar el movimiento',
        type: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    'w-full bg-[var(--glass-bg)] border border-[var(--glass-border)] rounded-xl px-4 py-3 text-texto-primario focus:outline-none focus:border-acento-primario focus:ring-1 focus:ring-acento-primario transition-all';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={esEntrada ? 'Entrada de mercancía' : 'Salida de mercancía'}
      className="fixed inset-0 z-[70] flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200"
    >
      <div className="bg-superficie w-full max-w-2xl rounded-t-3xl md:rounded-3xl border border-[var(--glass-border)] shadow-[var(--glass-shadow)] overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="p-5 md:p-6 border-b border-[var(--glass-border)] flex justify-between items-start gap-3 bg-[var(--glass-bg)]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                esEntrada ? 'bg-exito/10 text-exito' : 'bg-acento-aviso/10 text-acento-aviso'
              }`}
            >
              {esEntrada ? <PackagePlus size={20} aria-hidden="true" /> : <PackageMinus size={20} aria-hidden="true" />}
            </div>
            <div className="min-w-0">
              <h2 className="font-titulos text-lg sm:text-xl font-bold text-texto-primario">
                {esEntrada ? 'Entrada de mercancía' : 'Salida de mercancía'}
              </h2>
              <p className="text-xs text-texto-secundario mt-0.5">
                {esEntrada
                  ? 'Agrega unidades al stock sin editar cada producto.'
                  : 'Registra unidades que salen del inventario.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar formulario de movimiento"
            className="p-2 rounded-full hover:bg-[var(--glass-border)] text-texto-secundario transition-colors shrink-0"
          >
            <X size={24} />
          </button>
        </div>

        {/* Form Body */}
        <div className="overflow-y-auto p-5 md:p-6 pb-[calc(2rem+env(safe-area-inset-bottom))] md:pb-6">
          <form id="movimientoStockForm" onSubmit={handleSubmit} className="space-y-5">
            {/* Buscador de productos */}
            <div className="space-y-1.5">
              <label htmlFor="buscarProductoMovimiento" className="text-sm font-medium text-texto-secundario">
                Agregar producto al lote
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-texto-secundario">
                  <Search size={18} aria-hidden="true" />
                </div>
                <input
                  id="buscarProductoMovimiento"
                  type="text"
                  value={busqueda}
                  onChange={event => setBusqueda(event.target.value)}
                  placeholder="Buscar por nombre, SKU o marca..."
                  autoComplete="off"
                  className={`${inputClass} pl-11`}
                />
                {sugerencias.length > 0 && (
                  <ul className="absolute left-0 right-0 top-full mt-1 z-20 rounded-xl border border-borde-sutil bg-superficie shadow-xl overflow-hidden max-h-60 overflow-y-auto">
                    {sugerencias.map(producto => (
                      <li key={producto.id}>
                        <button
                          type="button"
                          onPointerDown={event => {
                            event.preventDefault();
                            agregarProducto(producto);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-acento-tenue transition-colors flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-texto-primario truncate">{producto.nombre}</p>
                            <p className="text-[11px] text-texto-secundario truncate">
                              {producto.marca} • {producto.sku} • Stock: {producto.stockActual}
                            </p>
                          </div>
                          <Plus size={16} className="text-acento-primario shrink-0" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {busqueda.trim() !== '' && sugerencias.length === 0 && (
                <p className="text-xs text-texto-secundario">
                  No hay más productos que coincidan con la búsqueda.
                </p>
              )}
            </div>

            {/* Líneas del lote */}
            {lineasConProducto.length === 0 ? (
              <div className="rounded-xl border border-dashed border-borde-sutil p-6 text-center text-sm text-texto-secundario">
                Busca y selecciona productos para armar el lote.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-texto-secundario">Productos del lote</p>
                  <span className="text-xs text-texto-secundario">
                    {lineasConProducto.length} producto(s)
                  </span>
                </div>

                {lineasConProducto.map(({ producto, cantidad }) => {
                  const cantidadNumero = Number(cantidad);
                  const excede =
                    !esEntrada && Number.isFinite(cantidadNumero) && cantidadNumero > producto.stockActual;
                  const resultado = stockResultante(producto, cantidad);

                  return (
                    <div
                      key={producto.id}
                      className={`rounded-xl border p-3 flex flex-col gap-3 sm:flex-row sm:items-center ${
                        excede
                          ? 'border-peligro/40 bg-peligro/5'
                          : 'border-borde-sutil bg-[var(--glass-bg)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-texto-primario truncate">{producto.nombre}</p>
                        <p className="text-[11px] text-texto-secundario truncate">
                          {producto.sku} • Stock actual: {producto.stockActual}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 sm:gap-3">
                        <label htmlFor={`cantidad-${producto.id}`} className="sr-only">
                          Cantidad de {producto.nombre}
                        </label>
                        <input
                          id={`cantidad-${producto.id}`}
                          type="number"
                          min="1"
                          step="1"
                          inputMode="numeric"
                          value={cantidad}
                          onChange={event => cambiarCantidad(producto.id, event.target.value)}
                          className="w-24 bg-fondo-principal/60 border border-borde-sutil rounded-lg px-3 py-2 text-center font-cifras font-bold text-texto-primario focus:outline-none focus:border-acento-primario"
                        />
                        <div className="text-xs text-texto-secundario whitespace-nowrap">
                          <span className="block text-[10px] uppercase tracking-wider">Nuevo stock</span>
                          <span
                            className={`font-cifras font-bold ${
                              excede ? 'text-peligro' : esEntrada ? 'text-exito' : 'text-texto-primario'
                            }`}
                          >
                            {resultado}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => quitarLinea(producto.id)}
                          aria-label={`Quitar ${producto.nombre}`}
                          className="p-2 rounded-lg text-texto-secundario hover:text-peligro hover:bg-peligro/10 transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {hayExcesoStock && (
              <p className="flex items-center gap-2 text-xs font-medium text-peligro">
                <AlertTriangle size={14} aria-hidden="true" />
                La cantidad de salida supera el stock disponible.
              </p>
            )}

            {hayLineasInvalidas && (
              <p className="flex items-center gap-2 text-xs font-medium text-peligro">
                <AlertTriangle size={14} aria-hidden="true" />
                Cada cantidad debe ser un número entero mayor que cero.
              </p>
            )}

            {!esEntrada && (
              <div className="space-y-1.5">
                <label htmlFor="motivoMovimiento" className="text-sm font-medium text-texto-secundario">
                  Motivo de la salida
                </label>
                <input
                  id="motivoMovimiento"
                  type="text"
                  value={motivo}
                  onChange={event => setMotivo(event.target.value)}
                  placeholder="Merma, daño, devolución a proveedor..."
                  className={inputClass}
                />
              </div>
            )}
          </form>
        </div>

        {/* Footer Actions */}
        <div className="p-5 border-t border-[var(--glass-border)] bg-[var(--glass-bg)] flex items-center justify-end gap-3 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 sm:flex-none px-6 py-3 rounded-xl font-medium text-texto-primario bg-[var(--glass-bg)] hover:bg-[var(--glass-border)] border border-[var(--glass-border)] transition-colors min-h-[44px]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="movimientoStockForm"
            disabled={isSubmitting || !puedeEnviar}
            className="flex-1 sm:flex-none px-6 sm:px-8 py-3 rounded-xl font-bold bg-acento-primario text-white shadow-lg shadow-acento-primario/20 hover:-translate-y-1 hover:shadow-acento-primario/40 hover:box-glow-primario active:scale-95 transition-all flex items-center justify-center gap-2 min-h-[44px] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-lg"
          >
            {esEntrada ? <PackagePlus size={20} aria-hidden="true" /> : <PackageMinus size={20} aria-hidden="true" />}
            {isSubmitting
              ? 'Registrando...'
              : esEntrada
                ? 'Registrar entrada'
                : 'Registrar salida'}
          </button>
        </div>
      </div>
    </div>
  );
}
