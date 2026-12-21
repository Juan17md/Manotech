'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTienda } from '@/context/TiendaContext';
import { MovimientoHistorial, TipoMovimientoInventario } from '@/types';
import {
  construirHistorialMovimientos,
  filtrarMovimientos,
  formatearFechaMovimiento,
  obtenerResumenMovimiento,
  obtenerUnidadesMovimiento,
  resumirMovimientos,
} from '@/utils/inventario';
import ModalEntradaStock from '@/components/inventario/ModalEntradaStock';
import DetalleMovimientoModal from '@/components/inventario/DetalleMovimientoModal';
import Toast, { MensajeToast } from '@/components/shared/Toast';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Ban,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Eye,
  PackageMinus,
  PackageOpen,
  PackagePlus,
  Search,
  ShoppingCart,
} from 'lucide-react';

const ITEMS_POR_PAGINA = 10;

const ETIQUETA_ORIGEN: Record<MovimientoHistorial['origen'], string> = {
  entrada: 'Entrada',
  salida: 'Manual',
  venta: 'Venta',
};

export default function MovimientosPage() {
  const { movimientos, ventas, loadingMovimientos, anularMovimientoStock } = useTienda();

  const [activeTab, setActiveTab] = useState<'entradas' | 'salidas'>('entradas');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [tipoModal, setTipoModal] = useState<TipoMovimientoInventario>('entrada');

  const [detalleOpen, setDetalleOpen] = useState(false);
  const [movimientoDetalle, setMovimientoDetalle] = useState<MovimientoHistorial | null>(null);

  const [movimientoAAnular, setMovimientoAAnular] = useState<MovimientoHistorial | null>(null);
  const [isAnulando, setIsAnulando] = useState(false);

  const [toastMessage, setToastMessage] = useState<MensajeToast | null>(null);

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const historial = useMemo(
    () => construirHistorialMovimientos(movimientos, ventas),
    [movimientos, ventas]
  );

  const entradas = useMemo(
    () => historial.filter(movimiento => movimiento.origen === 'entrada'),
    [historial]
  );

  const salidas = useMemo(
    () => historial.filter(movimiento => movimiento.origen !== 'entrada'),
    [historial]
  );

  const entradasFiltradas = useMemo(
    () => filtrarMovimientos(entradas, searchTerm),
    [entradas, searchTerm]
  );

  const salidasFiltradas = useMemo(
    () => filtrarMovimientos(salidas, searchTerm),
    [salidas, searchTerm]
  );

  const resumenEntradas = useMemo(
    () => resumirMovimientos(entradas.filter(movimiento => !movimiento.anulada)),
    [entradas]
  );

  const resumenSalidas = useMemo(
    () => resumirMovimientos(salidas.filter(movimiento => !movimiento.anulada)),
    [salidas]
  );

  const anuladasEntradas = entradas.length - resumenEntradas.registros;
  const anuladasSalidas = salidas.length - resumenSalidas.registros;

  const listaActiva = activeTab === 'entradas' ? entradasFiltradas : salidasFiltradas;
  const totalPaginas = Math.max(1, Math.ceil(listaActiva.length / ITEMS_POR_PAGINA));
  const paginaSegura = Math.min(currentPage, totalPaginas);
  const inicio = (paginaSegura - 1) * ITEMS_POR_PAGINA;
  const itemsPaginados = listaActiva.slice(inicio, inicio + ITEMS_POR_PAGINA);

  const handleTabChange = (tab: 'entradas' | 'salidas') => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(event.target.value);
    setCurrentPage(1);
  };

  const abrirModalMovimiento = (tipo: TipoMovimientoInventario) => {
    setTipoModal(tipo);
    setIsStockModalOpen(true);
  };

  const verDetalle = (movimiento: MovimientoHistorial) => {
    setMovimientoDetalle(movimiento);
    setDetalleOpen(true);
  };

  const puedeAnular = (movimiento: MovimientoHistorial) =>
    movimiento.origen !== 'venta' && !movimiento.anulada;

  const confirmarAnulacion = async () => {
    if (!movimientoAAnular) return;
    setIsAnulando(true);
    try {
      await anularMovimientoStock(movimientoAAnular.id);
      setToastMessage({
        title:
          movimientoAAnular.origen === 'entrada'
            ? 'Entrada anulada y stock revertido'
            : 'Salida anulada y stock restaurado',
        type: 'success',
      });
      setMovimientoAAnular(null);
    } catch (error) {
      setToastMessage({
        title: error instanceof Error ? error.message : 'Error al anular el movimiento',
        type: 'error',
      });
    } finally {
      setIsAnulando(false);
    }
  };

  const renderIcono = (movimiento: MovimientoHistorial) => {
    const clases =
      movimiento.origen === 'venta'
        ? 'bg-acento-primario/10 text-acento-primario'
        : movimiento.origen === 'entrada'
          ? 'bg-exito/10 text-exito'
          : 'bg-acento-aviso/10 text-acento-aviso';

    return (
      <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 ${clases}`}>
        {movimiento.origen === 'venta' ? (
          <ShoppingCart size={16} aria-hidden="true" />
        ) : movimiento.origen === 'entrada' ? (
          <ArrowDownToLine size={16} aria-hidden="true" />
        ) : (
          <ArrowUpFromLine size={16} aria-hidden="true" />
        )}
      </div>
    );
  };

  const esEntrada = activeTab === 'entradas';
  const resumenActivo = esEntrada ? resumenEntradas : resumenSalidas;
  const anuladasActivas = esEntrada ? anuladasEntradas : anuladasSalidas;

  return (
    <>
      <div className="space-y-4 md:space-y-6">
        {/* Cabecera y Acción */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-titulos font-bold text-2xl sm:text-3xl text-texto-primario">Movimientos</h2>
            <p className="text-texto-secundario mt-1 text-sm sm:text-base">
              Historial de entradas y salidas de tu inventario.
            </p>
          </div>

          <button
            onClick={() => abrirModalMovimiento(esEntrada ? 'entrada' : 'salida')}
            className="flex items-center justify-center gap-2 bg-acento-primario text-white font-bold px-4 sm:px-6 py-3 rounded-xl shadow-lg shadow-acento-primario/20 hover:-translate-y-1 hover:shadow-acento-primario/40 hover:box-glow-primario active:scale-95 transition-all min-h-[44px] shrink-0"
          >
            {esEntrada ? <PackagePlus size={20} aria-hidden="true" /> : <PackageMinus size={20} aria-hidden="true" />}
            <span className="hidden sm:inline">{esEntrada ? 'Nueva entrada' : 'Registrar salida'}</span>
            <span className="sm:hidden">{esEntrada ? 'Entrada' : 'Salida'}</span>
          </button>
        </div>

        {/* KPIs del tab activo */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-5">
          <div className="glass-panel p-5 md:p-6 rounded-2xl flex items-center justify-between hover:-translate-y-1 hover:shadow-xl hover:shadow-acento-primario/10 transition-all duration-300">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-texto-secundario font-medium">
                {esEntrada ? 'Lotes registrados' : 'Salidas registradas'}
              </p>
              <h3 className="font-cifras font-bold text-2xl sm:text-3xl text-texto-primario mt-1">
                {resumenActivo.registros}
              </h3>
              {anuladasActivas > 0 && (
                <p className="text-[11px] text-texto-secundario mt-0.5">
                  {anuladasActivas} anulada{anuladasActivas === 1 ? '' : 's'}
                </p>
              )}
            </div>
            <div
              className={`w-10 h-10 md:w-12 md:h-12 rounded-xl flex items-center justify-center shrink-0 ml-3 ${
                esEntrada ? 'bg-exito/10 text-exito' : 'bg-acento-aviso/10 text-acento-aviso'
              }`}
            >
              {esEntrada ? <ArrowDownToLine size={22} aria-hidden="true" /> : <ArrowUpFromLine size={22} aria-hidden="true" />}
            </div>
          </div>

          <div className="glass-panel p-5 md:p-6 rounded-2xl flex items-center justify-between hover:-translate-y-1 hover:shadow-xl hover:shadow-acento-primario/10 transition-all duration-300">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-texto-secundario font-medium">
                {esEntrada ? 'Unidades ingresadas' : 'Unidades egresadas'}
              </p>
              <h3 className="font-cifras font-bold text-2xl sm:text-3xl text-acento-primario mt-1">
                {resumenActivo.unidades}
              </h3>
            </div>
            <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-acento-primario/10 flex items-center justify-center text-acento-primario shrink-0 ml-3">
              <PackageOpen size={22} aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Tabs Entradas / Salidas */}
        <div className="p-1 glass-panel rounded-xl flex w-full sm:w-auto sm:inline-flex">
          <button
            onClick={() => handleTabChange('entradas')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 rounded-lg text-sm font-bold transition-all duration-300 ${
              activeTab === 'entradas'
                ? 'bg-exito text-white shadow-md'
                : 'text-texto-secundario hover:text-texto-primario hover:bg-superficie-hover'
            }`}
          >
            <ArrowDownToLine size={16} aria-hidden="true" />
            Entradas
          </button>
          <button
            onClick={() => handleTabChange('salidas')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 rounded-lg text-sm font-bold transition-all duration-300 ${
              activeTab === 'salidas'
                ? 'bg-acento-primario text-white shadow-md'
                : 'text-texto-secundario hover:text-texto-primario hover:bg-superficie-hover'
            }`}
          >
            <ArrowUpFromLine size={16} aria-hidden="true" />
            Salidas
          </button>
        </div>

        {/* Búsqueda */}
        <div className="glass-panel p-2 rounded-xl flex">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-texto-secundario">
              <Search size={18} aria-hidden="true" />
            </div>
            <input
              type="text"
              placeholder={
                esEntrada
                  ? 'Buscar por producto o SKU en las entradas...'
                  : 'Buscar por producto, SKU o motivo en las salidas...'
              }
              value={searchTerm}
              onChange={handleSearchChange}
              className="w-full bg-transparent text-texto-primario pl-11 pr-4 py-3 min-h-[44px] rounded-lg focus:outline-none focus:bg-superficie-hover transition-colors text-sm sm:text-base"
              aria-label="Buscar movimientos"
            />
          </div>
        </div>

        {/* Listado */}
        {loadingMovimientos ? (
          <div className="glass-panel p-8 rounded-2xl flex flex-col items-center justify-center text-texto-secundario animate-pulse">
            <PackageOpen size={40} className="mb-3 opacity-50" aria-hidden="true" />
            <p>Cargando movimientos...</p>
          </div>
        ) : listaActiva.length === 0 ? (
          <div className="glass-panel p-8 rounded-2xl flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-superficie-hover flex items-center justify-center text-texto-secundario mb-4">
              {esEntrada ? <ArrowDownToLine size={28} aria-hidden="true" /> : <ArrowUpFromLine size={28} aria-hidden="true" />}
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-texto-primario">
              {searchTerm.trim() !== ''
                ? 'Sin resultados'
                : esEntrada
                  ? 'No hay entradas registradas'
                  : 'No hay salidas registradas'}
            </h3>
            <p className="text-texto-secundario mt-2 text-sm sm:text-base max-w-sm">
              {searchTerm.trim() !== ''
                ? `No se encontraron movimientos para "${searchTerm}".`
                : esEntrada
                  ? 'Las entradas de mercancía que registres aparecerán aquí.'
                  : 'Las ventas y las salidas manuales aparecerán aquí.'}
            </p>
          </div>
        ) : (
          <>
            {/* Vista móvil (tarjetas) */}
            <div className="flex flex-col gap-3 md:hidden">
              {itemsPaginados.map(movimiento => (
                <div
                  key={`${movimiento.origen}-${movimiento.id}`}
                  className={`glass-panel p-4 rounded-xl flex flex-col gap-3 transition-all ${
                    movimiento.anulada ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {renderIcono(movimiento)}
                      <div className="min-w-0">
                        <h4
                          className={`font-bold leading-tight text-sm truncate ${
                            movimiento.anulada ? 'line-through text-texto-secundario' : 'text-texto-primario'
                          }`}
                        >
                          {obtenerResumenMovimiento(movimiento)}
                        </h4>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[11px] text-texto-secundario">
                          <span className="flex items-center gap-1 whitespace-nowrap">
                            <Calendar size={10} aria-hidden="true" />
                            {formatearFechaMovimiento(movimiento.fecha)}
                          </span>
                          {!esEntrada && (
                            <>
                              <span>•</span>
                              <span className="font-medium">
                                {ETIQUETA_ORIGEN[movimiento.origen]}
                                {movimiento.motivo ? `: ${movimiento.motivo}` : ''}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[10px] uppercase tracking-wider text-texto-secundario">Unidades</p>
                      <p
                        className={`font-cifras font-bold ${
                          esEntrada ? 'text-exito' : 'text-acento-primario'
                        }`}
                      >
                        {esEntrada ? '+' : '-'}
                        {obtenerUnidadesMovimiento(movimiento)} und.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-borde-sutil/70 pt-2.5">
                    {movimiento.anulada ? (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-peligro/10 text-peligro font-bold uppercase text-[9px] tracking-wide">
                        Anulada
                      </span>
                    ) : (
                      <span className="text-[11px] text-texto-secundario">
                        {movimiento.items.length} producto{movimiento.items.length === 1 ? '' : 's'}
                      </span>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => verDetalle(movimiento)}
                        className="p-2 rounded-lg bg-superficie-hover text-texto-primario hover:bg-acento-primario/10 hover:text-acento-primario transition-colors"
                        title="Ver detalle"
                        aria-label={`Ver detalle de ${obtenerResumenMovimiento(movimiento)}`}
                      >
                        <Eye size={16} />
                      </button>
                      {puedeAnular(movimiento) && (
                        <button
                          onClick={() => setMovimientoAAnular(movimiento)}
                          className="p-2 rounded-lg bg-peligro/10 text-peligro hover:bg-peligro/20 transition-colors"
                          title="Anular movimiento"
                          aria-label={`Anular ${obtenerResumenMovimiento(movimiento)}`}
                        >
                          <Ban size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Vista escritorio (tabla) */}
            <div className="hidden md:block glass-panel rounded-xl overflow-hidden border border-borde-sutil">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-borde-sutil bg-superficie-hover text-[11px] font-bold uppercase tracking-wider text-texto-secundario">
                      <th className="py-4 px-4">Fecha</th>
                      <th className="py-4 px-4">Productos</th>
                      {!esEntrada && <th className="py-4 px-4">Origen</th>}
                      <th className="py-4 px-4 text-center">Unidades</th>
                      <th className="py-4 px-4 text-center">Estado</th>
                      <th className="py-4 px-4 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-borde-sutil/70 text-sm">
                    {itemsPaginados.map(movimiento => (
                      <tr
                        key={`${movimiento.origen}-${movimiento.id}`}
                        className={`hover:bg-white/[0.03] transition-colors ${
                          movimiento.anulada ? 'opacity-55' : ''
                        }`}
                      >
                        <td className="py-3.5 px-4 text-xs text-texto-secundario whitespace-nowrap">
                          {formatearFechaMovimiento(movimiento.fecha)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            {renderIcono(movimiento)}
                            <div className="min-w-0">
                              <p
                                className={`font-bold leading-tight ${
                                  movimiento.anulada
                                    ? 'line-through text-texto-secundario'
                                    : 'text-texto-primario'
                                }`}
                              >
                                {obtenerResumenMovimiento(movimiento)}
                              </p>
                              <p className="text-[11px] text-texto-secundario mt-0.5">
                                {movimiento.items.length} producto{movimiento.items.length === 1 ? '' : 's'}
                              </p>
                            </div>
                          </div>
                        </td>
                        {!esEntrada && (
                          <td className="py-3.5 px-4">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-superficie-hover border border-borde-sutil text-xs font-medium text-texto-primario">
                              {ETIQUETA_ORIGEN[movimiento.origen]}
                            </span>
                            {movimiento.motivo && (
                              <p className="text-[11px] text-texto-secundario mt-1 max-w-[220px] truncate">
                                {movimiento.motivo}
                              </p>
                            )}
                          </td>
                        )}
                        <td className="py-3.5 px-4 text-center font-cifras font-bold text-texto-primario whitespace-nowrap">
                          <span className={esEntrada ? 'text-exito' : 'text-acento-primario'}>
                            {esEntrada ? '+' : '-'}
                            {obtenerUnidadesMovimiento(movimiento)}
                          </span>{' '}
                          und.
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {movimiento.anulada ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-peligro/10 text-peligro font-bold uppercase text-[10px] tracking-wide">
                              Anulada
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-exito/10 text-exito font-bold uppercase text-[10px] tracking-wide">
                              Activa
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => verDetalle(movimiento)}
                              className="p-2 rounded-lg bg-superficie-hover text-texto-primario hover:bg-acento-primario/10 hover:text-acento-primario transition-colors"
                              title="Ver detalle"
                              aria-label={`Ver detalle de ${obtenerResumenMovimiento(movimiento)}`}
                            >
                              <Eye size={15} />
                            </button>
                            {puedeAnular(movimiento) && (
                              <button
                                onClick={() => setMovimientoAAnular(movimiento)}
                                className="p-2 rounded-lg bg-peligro/10 text-peligro hover:bg-peligro/20 transition-colors"
                                title="Anular movimiento"
                                aria-label={`Anular ${obtenerResumenMovimiento(movimiento)}`}
                              >
                                <Ban size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Paginación */}
            {totalPaginas > 1 && (
              <div className="flex items-center justify-between glass-panel p-4 rounded-xl">
                <p className="text-xs sm:text-sm text-texto-secundario">
                  Mostrando <span className="font-bold text-texto-primario">{inicio + 1}</span> a{' '}
                  <span className="font-bold text-texto-primario">
                    {Math.min(inicio + ITEMS_POR_PAGINA, listaActiva.length)}
                  </span>{' '}
                  de <span className="font-bold text-texto-primario">{listaActiva.length}</span>
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(pagina => Math.max(1, pagina - 1))}
                    disabled={paginaSegura === 1}
                    aria-label="Página anterior"
                    className="p-2 rounded-lg bg-superficie-hover text-texto-primario hover:bg-superficie-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <div className="text-sm font-medium text-texto-primario px-2">
                    {paginaSegura} / {totalPaginas}
                  </div>
                  <button
                    onClick={() => setCurrentPage(pagina => Math.min(totalPaginas, pagina + 1))}
                    disabled={paginaSegura === totalPaginas}
                    aria-label="Página siguiente"
                    className="p-2 rounded-lg bg-superficie-hover text-texto-primario hover:bg-superficie-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal de entrada por lote / salida manual */}
      <ModalEntradaStock
        isOpen={isStockModalOpen}
        onClose={() => setIsStockModalOpen(false)}
        tipo={tipoModal}
        onNotify={setToastMessage}
      />

      {/* Modal de detalle */}
      <DetalleMovimientoModal
        isOpen={detalleOpen}
        onClose={() => {
          setDetalleOpen(false);
          setMovimientoDetalle(null);
        }}
        movimiento={movimientoDetalle}
      />

      {/* Confirmación de anulación */}
      {movimientoAAnular && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-superficie w-full max-w-sm rounded-3xl border border-[var(--glass-border)] shadow-[var(--glass-shadow)] p-6 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 rounded-full bg-peligro/10 text-peligro flex items-center justify-center">
                <Ban size={24} aria-hidden="true" />
              </div>
              <h3 className="font-titulos text-lg font-bold text-texto-primario">
                {movimientoAAnular.origen === 'entrada' ? '¿Anular esta entrada?' : '¿Anular esta salida?'}
              </h3>
              <p className="text-xs text-texto-secundario leading-relaxed">
                {movimientoAAnular.origen === 'entrada'
                  ? 'Se restarán del stock las unidades ingresadas. La entrada quedará registrada como anulada.'
                  : 'Se devolverán al stock las unidades retiradas. La salida quedará registrada como anulada.'}
              </p>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={isAnulando}
                onClick={() => setMovimientoAAnular(null)}
                className="flex-1 py-2.5 rounded-xl font-medium text-texto-primario bg-[var(--glass-bg)] hover:bg-[var(--glass-border)] border border-[var(--glass-border)] transition-colors text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isAnulando}
                onClick={confirmarAnulacion}
                className="flex-1 py-2.5 rounded-xl font-bold bg-peligro text-white hover:scale-105 active:scale-95 transition-all text-sm flex items-center justify-center gap-1.5"
              >
                {isAnulando ? 'Anulando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      <Toast mensaje={toastMessage} />
    </>
  );
}
