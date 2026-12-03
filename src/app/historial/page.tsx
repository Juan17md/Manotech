'use client';

import { useState, useEffect } from 'react';
import { useTienda } from '@/context/TiendaContext';
import { Search, ReceiptText, Receipt, Calendar, ChevronLeft, ChevronRight, ArrowRightLeft, TrendingDown, ShoppingCart, Ban, Eye } from 'lucide-react';
import { obtenerTotalVentaCobrada, obtenerIncrementoVenta, obtenerCantidadTotal, obtenerResumenProductos, obtenerEtiquetaPagoVenta, obtenerDesglosePagoVenta, obtenerPagosVenta, Venta } from '@/types';
import DetalleVentaModal from '@/components/finanzas/DetalleVentaModal';
import BotonExportar from '@/components/shared/BotonExportar';
import { exportarVentasExcel, exportarGastosExcel } from '@/utils/exportExcel';
import { exportarVentasPdf, exportarGastosPdf } from '@/utils/exportPdf';
import { obtenerDescripcionGasto, obtenerMontoGasto } from '@/utils/gastos';
import Toast, { MensajeToast } from '@/components/shared/Toast';

export default function HistorialPage() {
  const { ventas, gastos, anularVenta, tasaBCV } = useTienda();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTab, setActiveTab] = useState<'ventas' | 'gastos'>('ventas');
  const [ventaAAnular, setVentaAAnular] = useState<string | null>(null);
  const [isAnulando, setIsAnulando] = useState(false);
  const [toastMessage, setToastMessage] = useState<MensajeToast | null>(null);
  const itemsPerPage = 10;

  // Ocultar toast automáticamente
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Handler Exportar a Excel
  const handleExportarExcel = async () => {
    const fechaStr = new Date().toISOString().split('T')[0];
    try {
      if (activeTab === 'ventas') {
        if (ventasFiltradas.length === 0) {
          setToastMessage({ title: 'No hay ventas registradas para exportar', type: 'error' });
          return;
        }
        await exportarVentasExcel(ventasFiltradas, tasaBCV, `Ventas_Desglosadas_${fechaStr}`);
        setToastMessage({ title: 'Excel de ventas descargado con éxito', type: 'success' });
      } else {
        if (gastosFiltrados.length === 0) {
          setToastMessage({ title: 'No hay gastos registrados para exportar', type: 'error' });
          return;
        }
        await exportarGastosExcel(gastosFiltrados, tasaBCV, `Gastos_Operativos_${fechaStr}`);
        setToastMessage({ title: 'Excel de gastos descargado con éxito', type: 'success' });
      }
    } catch (error) {
      console.error("Error al exportar a Excel:", error);
      setToastMessage({ title: 'Error al generar el archivo Excel', type: 'error' });
    }
  };

  // Handler Exportar a PDF
  const handleExportarPdf = async () => {
    const fechaStr = new Date().toISOString().split('T')[0];
    try {
      if (activeTab === 'ventas') {
        if (ventasFiltradas.length === 0) {
          setToastMessage({ title: 'No hay ventas registradas para exportar', type: 'error' });
          return;
        }
        await exportarVentasPdf(ventasFiltradas, tasaBCV, `Ventas_Desglosadas_${fechaStr}`);
        setToastMessage({ title: 'PDF de ventas descargado con éxito', type: 'success' });
      } else {
        if (gastosFiltrados.length === 0) {
          setToastMessage({ title: 'No hay gastos registrados para exportar', type: 'error' });
          return;
        }
        await exportarGastosPdf(gastosFiltrados, tasaBCV, `Gastos_Operativos_${fechaStr}`);
        setToastMessage({ title: 'PDF de gastos descargado con éxito', type: 'success' });
      }
    } catch (error) {
      console.error("Error al exportar a PDF:", error);
      setToastMessage({ title: 'Error al generar el archivo PDF', type: 'error' });
    }
  };

  // Detalle de Venta
  const [selectedVentaDetalle, setSelectedVentaDetalle] = useState<Venta | null>(null);
  const [modalDetalleOpen, setModalDetalleOpen] = useState(false);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1);
  };

  // Filtrado de ventas
  const ventasFiltradas = ventas.filter(v => {
    const resumen = obtenerResumenProductos(v).toLowerCase();
    const term = searchTerm.toLowerCase();
    return resumen.includes(term) ||
      v.metodoPago.toLowerCase().includes(term) ||
      obtenerPagosVenta(v).some(pago => pago.metodoPago.toLowerCase().includes(term)) ||
      (v.nombreCliente || '').toLowerCase().includes(term) ||
      (v.cedulaCliente || '').toLowerCase().includes(term);
  });

  // Filtrado de gastos defensivo
  const gastosFiltrados = gastos.filter(g => {
    const desc = obtenerDescripcionGasto(g).toLowerCase();
    const cat = (g.categoria || '').toLowerCase();
    const term = searchTerm.toLowerCase();
    return desc.includes(term) || cat.includes(term);
  });

  // Paginación dinámica según tab activo
  const itemsActivos = activeTab === 'ventas' ? ventasFiltradas : gastosFiltrados;
  const totalPages = Math.ceil(itemsActivos.length / itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;

  const ventasPaginadas = ventasFiltradas.slice(indexOfFirstItem, indexOfLastItem);
  const gastosPaginados = gastosFiltrados.slice(indexOfFirstItem, indexOfLastItem);

  const formatearFecha = (isoString?: string) => {
    if (!isoString) return 'Sin fecha';
    const fecha = new Date(isoString);
    if (isNaN(fecha.getTime())) return 'Sin fecha';
    return new Intl.DateTimeFormat('es-VE', { 
      day: '2-digit', month: 'short', year: 'numeric', 
      hour: '2-digit', minute: '2-digit' 
    }).format(fecha);
  };

  // Reset página al cambiar de tab
  const handleTabChange = (tab: 'ventas' | 'gastos') => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  return (
    <>
      <div className="space-y-4 md:space-y-6">
      
      {/* Cabecera y Acciones */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-titulos font-bold text-2xl sm:text-3xl text-texto-primario">Historial</h2>
          <p className="text-texto-secundario mt-1 text-sm sm:text-base">Registro cronológico de todos tus movimientos.</p>
        </div>

        <BotonExportar
          onExportarExcel={handleExportarExcel}
          onExportarPdf={handleExportarPdf}
          texto={`Exportar ${activeTab === 'ventas' ? 'Ventas' : 'Gastos'}`}
        />
      </div>

      {/* Tabs Ventas / Gastos */}
      <div className="p-1 glass-panel rounded-xl flex w-full sm:w-auto sm:inline-flex">
        <button
          onClick={() => handleTabChange('ventas')}
          className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 rounded-lg text-sm font-bold transition-all duration-300 ${
            activeTab === 'ventas' 
              ? 'bg-exito text-white shadow-md' 
              : 'text-texto-secundario hover:text-texto-primario hover:bg-superficie-hover'
          }`}
        >
          <ShoppingCart size={16} />
          Ventas
        </button>
        <button
          onClick={() => handleTabChange('gastos')}
          className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 rounded-lg text-sm font-bold transition-all duration-300 ${
            activeTab === 'gastos' 
              ? 'bg-peligro text-white shadow-md' 
              : 'text-texto-secundario hover:text-texto-primario hover:bg-superficie-hover'
          }`}
        >
          <Receipt size={16} />
          Gastos
        </button>
      </div>

      {/* Barra de Búsqueda */}
      <div className="glass-panel p-2 rounded-xl flex">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-texto-secundario">
            <Search size={18} />
          </div>
          <input 
            type="text" 
            placeholder={activeTab === 'ventas' ? "Buscar por producto o método de pago..." : "Buscar por descripción o categoría..."} 
            value={searchTerm}
            onChange={handleSearchChange}
            className="w-full bg-transparent text-texto-primario pl-11 pr-4 py-3 min-h-[44px] rounded-lg focus:outline-none focus:bg-superficie-hover transition-colors text-sm sm:text-base"
          />
        </div>
      </div>

      {/* ===== TAB: VENTAS ===== */}
      {activeTab === 'ventas' && (
        <>
          {ventas.length === 0 ? (
            <div className="glass-panel p-8 rounded-2xl flex flex-col items-center justify-center text-center">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-superficie-hover flex items-center justify-center text-texto-secundario mb-4">
                <ReceiptText size={28} />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-texto-primario">No hay ventas registradas</h3>
              <p className="text-texto-secundario mt-2 text-sm sm:text-base">Tus ventas aparecerán aquí de forma automática.</p>
            </div>
          ) : (
            <>
              {/* Vista Móvil (Tarjetas) */}
              <div className="flex flex-col gap-3 md:hidden">
                {ventasPaginadas.map((venta) => (
                  <div key={venta.id} className={`glass-panel p-4 rounded-xl flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 transition-all ${venta.anulada ? 'opacity-55' : ''}`}>
                    
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0 ${venta.anulada ? 'bg-superficie-hover text-texto-secundario' : 'bg-exito/10 text-exito'}`}>
                        <ReceiptText size={18} />
                      </div>
                      <div className="min-w-0">
                        <h4 className={`font-bold leading-tight text-sm sm:text-base truncate ${venta.anulada ? 'line-through text-texto-secundario' : 'text-texto-primario'}`}>{obtenerResumenProductos(venta)}</h4>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[11px] sm:text-xs text-texto-secundario">
                          <span className="flex items-center gap-1 whitespace-nowrap"><Calendar size={10} /> {formatearFecha(venta.fecha)}</span>
                          <span className="hidden sm:inline">•</span>
                          <span className="flex items-center gap-1 whitespace-nowrap"><ArrowRightLeft size={10} /> {obtenerEtiquetaPagoVenta(venta)}</span>
                          {venta.anulada && (
                            <>
                              <span className="hidden sm:inline">•</span>
                              <span className="px-1.5 py-0.5 rounded bg-peligro/10 text-peligro font-bold uppercase text-[9px] tracking-wide">Anulada</span>
                            </>
                          )}
                        </div>

                        {/* Información del Cliente si existe */}
                        {(venta.nombreCliente || venta.cedulaCliente || venta.telefonoCliente || venta.direccionCliente) && (
                          <div className="mt-2 p-2 rounded-lg bg-superficie-hover border border-borde-sutil/70 max-w-md text-[10px] sm:text-xs">
                            <p className="font-bold text-texto-primario/95 mb-1 flex items-center gap-1">
                              <span>Cliente:</span>
                              <span className="font-normal text-texto-secundario">{venta.nombreCliente || 'No especificado'}</span>
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 text-texto-secundario">
                              {venta.cedulaCliente && (
                                <div>
                                  <span className="font-medium text-texto-secundario/80 uppercase text-[9px] mr-1">Cédula:</span>
                                  <span className="text-texto-primario/80">{venta.cedulaCliente}</span>
                                </div>
                              )}
                              {venta.telefonoCliente && (
                                <div>
                                  <span className="font-medium text-texto-secundario/80 uppercase text-[9px] mr-1">Teléfono:</span>
                                  <span className="text-texto-primario/80">{venta.telefonoCliente}</span>
                                </div>
                              )}
                              {venta.direccionCliente && (
                                <div className="col-span-1 sm:col-span-2">
                                  <span className="font-medium text-texto-secundario/80 uppercase text-[9px] mr-1">Dirección:</span>
                                  <span className="text-texto-primario/80">{venta.direccionCliente}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 border-t border-borde-sutil/70 sm:border-t-0 pt-2.5 sm:pt-0">
                      <div className="text-left sm:text-right">
                        <p className="text-[10px] sm:text-xs text-texto-secundario uppercase tracking-wider mb-0.5">Cantidad</p>
                        <p className="font-cifras font-bold text-texto-primario text-sm sm:text-base">{obtenerCantidadTotal(venta)} und.</p>
                      </div>
                      
                      <div className="text-right">
                        <p className="text-[10px] sm:text-xs text-texto-secundario uppercase tracking-wider mb-0.5">Total Cobrado</p>
                        <p className={`font-cifras font-bold text-base sm:text-lg ${venta.anulada ? 'text-texto-secundario line-through' : 'text-exito'}`}>
                          ${obtenerTotalVentaCobrada(venta).toFixed(2)}
                        </p>
                        {obtenerIncrementoVenta(venta) > 0 && (
                          <p className="text-[10px] text-acento-aviso font-cifras font-bold">
                            +${obtenerIncrementoVenta(venta).toFixed(2)} inc. Bs
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          onClick={() => { setSelectedVentaDetalle(venta); setModalDetalleOpen(true); }}
                          className="p-2 sm:p-2.5 rounded-lg bg-superficie-hover hover:bg-superficie-hover text-texto-primario transition-colors cursor-pointer flex items-center justify-center"
                          title="Ver detalles"
                        >
                          <Eye size={16} />
                        </button>
                        {!venta.anulada && (
                          <button
                            onClick={() => setVentaAAnular(venta.id)}
                            className="p-2 sm:p-2.5 rounded-lg bg-peligro/10 hover:bg-peligro/20 text-peligro transition-colors cursor-pointer flex items-center justify-center"
                            title="Anular venta"
                          >
                            <Ban size={16} />
                          </button>
                        )}
                      </div>
                    </div>

                  </div>
                ))}
              </div>

              {/* Vista Escritorio (Tabla) */}
              <div className="hidden md:block glass-panel rounded-xl overflow-hidden border border-borde-sutil">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-borde-sutil bg-superficie-hover text-[11px] font-bold uppercase tracking-wider text-texto-secundario">
                        <th className="py-4 px-4">Producto</th>
                        <th className="py-4 px-4">Cliente</th>
                        <th className="py-4 px-4">Fecha</th>
                        <th className="py-4 px-4">Método de Pago</th>
                        <th className="py-4 px-4 text-center">Cantidad</th>
                        <th className="py-4 px-4 text-right">Total Cobrado</th>
                        <th className="py-4 px-4 text-center">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-borde-sutil/70 text-sm">
                      {ventasPaginadas.map((venta) => (
                        <tr key={venta.id} className={`hover:bg-white/[0.03] transition-colors ${venta.anulada ? 'opacity-50' : ''}`}>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${venta.anulada ? 'bg-superficie-hover text-texto-secundario' : 'bg-exito/10 text-exito'}`}>
                                <ReceiptText size={16} />
                              </div>
                              <div>
                                <p className={`font-bold leading-tight ${venta.anulada ? 'line-through text-texto-secundario' : 'text-texto-primario'}`}>{obtenerResumenProductos(venta)}</p>
                                {venta.anulada && (
                                  <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-peligro/10 text-peligro font-bold uppercase text-[9px] tracking-wide">Anulada</span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            {venta.nombreCliente ? (
                              <div>
                                <p className="font-medium text-texto-primario/90 text-xs">{venta.nombreCliente}</p>
                                {(venta.cedulaCliente || venta.telefonoCliente) && (
                                  <p className="text-[11px] text-texto-secundario">{venta.cedulaCliente || venta.telefonoCliente}</p>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-texto-secundario/60 italic">Cliente General</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-texto-secundario whitespace-nowrap">
                            {formatearFecha(venta.fecha)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-superficie-hover border border-borde-sutil text-xs font-medium text-texto-primario"
                              title={obtenerDesglosePagoVenta(venta)}
                            >
                              <ArrowRightLeft size={12} className="text-exito" />
                              {obtenerEtiquetaPagoVenta(venta)}
                            </span>
                            {(venta.pagos?.length ?? 0) > 1 && (
                              <p className="text-[10px] text-texto-secundario mt-1 max-w-[240px] truncate">
                                {obtenerDesglosePagoVenta(venta)}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center font-cifras font-bold text-texto-primario">
                            {obtenerCantidadTotal(venta)} und.
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <span className={`font-cifras font-bold text-base ${venta.anulada ? 'text-texto-secundario line-through' : 'text-exito'}`}>
                              ${obtenerTotalVentaCobrada(venta).toFixed(2)}
                            </span>
                            {obtenerIncrementoVenta(venta) > 0 && (
                              <p className="text-[10px] text-acento-aviso font-cifras font-bold mt-0.5">
                                +${obtenerIncrementoVenta(venta).toFixed(2)} inc. Bs
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => { setSelectedVentaDetalle(venta); setModalDetalleOpen(true); }}
                                className="p-2 rounded-lg bg-superficie-hover hover:bg-superficie-hover text-texto-primario transition-colors cursor-pointer"
                                title="Ver detalles"
                              >
                                <Eye size={15} />
                              </button>
                              {!venta.anulada && (
                                <button
                                  onClick={() => setVentaAAnular(venta.id)}
                                  className="p-2 rounded-lg bg-peligro/10 hover:bg-peligro/20 text-peligro transition-colors cursor-pointer"
                                  title="Anular venta"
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

              {ventasFiltradas.length === 0 && searchTerm !== '' && (
                <p className="text-center text-texto-secundario py-8 text-sm">No se encontraron ventas para &quot;{searchTerm}&quot;.</p>
              )}
            </>
          )}
        </>
      )}

      {/* ===== TAB: GASTOS ===== */}
      {activeTab === 'gastos' && (
        <>
          {gastos.length === 0 ? (
            <div className="glass-panel p-8 rounded-2xl flex flex-col items-center justify-center text-center">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-superficie-hover flex items-center justify-center text-texto-secundario mb-4">
                <Receipt size={28} />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-texto-primario">No hay gastos registrados</h3>
              <p className="text-texto-secundario mt-2 text-sm sm:text-base">Tus gastos operativos aparecerán aquí de forma automática.</p>
            </div>
          ) : (
            <>
              {/* Vista Móvil (Tarjetas) */}
              <div className="flex flex-col gap-3 md:hidden">
                {gastosPaginados.map((gasto) => {
                  const desc = obtenerDescripcionGasto(gasto);
                  const cat = gasto.categoria || 'Otros';
                  const monto = obtenerMontoGasto(gasto);

                  return (
                    <div key={gasto.id} className="glass-panel p-4 rounded-xl flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-peligro/10 text-peligro flex items-center justify-center shrink-0">
                          <TrendingDown size={18} />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-texto-primario leading-tight text-sm sm:text-base truncate">{desc}</h4>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[11px] sm:text-xs text-texto-secundario">
                            <span className="flex items-center gap-1 whitespace-nowrap"><Calendar size={10} /> {formatearFecha(gasto.fecha)}</span>
                            <span className="hidden sm:inline">•</span>
                            <span className="inline-flex px-1.5 py-0.5 rounded bg-superficie-hover border border-borde-sutil text-[10px] sm:text-xs whitespace-nowrap">{cat}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end border-t border-borde-sutil/70 sm:border-t-0 pt-2.5 sm:pt-0">
                        <div className="text-right">
                          <p className="text-[10px] sm:text-xs text-texto-secundario uppercase tracking-wider mb-0.5">Egreso</p>
                          <p className="font-cifras font-bold text-peligro text-base sm:text-lg">
                            -${monto.toFixed(2)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Vista Escritorio (Tabla) */}
              <div className="hidden md:block glass-panel rounded-xl overflow-hidden border border-borde-sutil">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-borde-sutil bg-superficie-hover text-[11px] font-bold uppercase tracking-wider text-texto-secundario">
                        <th className="py-4 px-4">Descripción del Gasto</th>
                        <th className="py-4 px-4">Categoría</th>
                        <th className="py-4 px-4">Fecha</th>
                        <th className="py-4 px-4 text-right">Monto (USD)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-borde-sutil/70 text-sm">
                      {gastosPaginados.map((gasto) => {
                        const desc = obtenerDescripcionGasto(gasto);
                        const cat = gasto.categoria || 'Otros';
                        const monto = obtenerMontoGasto(gasto);

                        return (
                          <tr key={gasto.id} className="hover:bg-white/[0.03] transition-colors">
                            <td className="py-3.5 px-4 font-bold text-texto-primario">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-peligro/10 text-peligro flex items-center justify-center shrink-0">
                                  <TrendingDown size={16} />
                                </div>
                                <span>{desc}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="inline-flex px-2.5 py-1 rounded-lg bg-superficie-hover border border-borde-sutil text-xs font-medium text-texto-primario">
                                {cat}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-texto-secundario whitespace-nowrap">
                              {formatearFecha(gasto.fecha)}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <span className="font-cifras font-bold text-base text-peligro">
                                -${monto.toFixed(2)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {gastosFiltrados.length === 0 && searchTerm !== '' && (
                <p className="text-center text-texto-secundario py-8 text-sm">No se encontraron gastos para &quot;{searchTerm}&quot;.</p>
              )}
            </>
          )}
        </>
      )}

      {/* Paginación */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between glass-panel p-4 rounded-xl mt-2">
          <p className="text-xs sm:text-sm text-texto-secundario">
            Mostrando <span className="font-bold text-texto-primario">{indexOfFirstItem + 1}</span> a <span className="font-bold text-texto-primario">{Math.min(indexOfLastItem, itemsActivos.length)}</span> de <span className="font-bold text-texto-primario">{itemsActivos.length}</span>
          </p>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-2 rounded-lg bg-superficie-hover text-texto-primario hover:bg-superficie-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="text-sm font-medium text-texto-primario px-2">
              {currentPage} / {totalPages}
            </div>
            <button 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-2 rounded-lg bg-superficie-hover text-texto-primario hover:bg-superficie-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
      
      {/* Modal de Confirmación de Anulación */}
      {ventaAAnular && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-superficie w-full max-w-sm rounded-3xl border border-[var(--glass-border)] shadow-[var(--glass-shadow)] p-6 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 rounded-full bg-peligro/10 text-peligro flex items-center justify-center">
                <Ban size={24} />
              </div>
              <h3 className="font-titulos text-lg font-bold text-texto-primario">¿Anular esta venta?</h3>
              <p className="text-xs text-texto-secundario leading-relaxed">
                Esta acción no se puede deshacer. Se reajustará el stock y las finanzas automáticamente.
              </p>
            </div>
            
            <div className="flex gap-3">
              <button
                type="button"
                disabled={isAnulando}
                onClick={() => setVentaAAnular(null)}
                className="flex-1 py-2.5 rounded-xl font-medium text-texto-primario bg-[var(--glass-bg)] hover:bg-[var(--glass-border)] border border-[var(--glass-border)] transition-colors text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isAnulando}
                onClick={async () => {
                  setIsAnulando(true);
                  try {
                    await anularVenta(ventaAAnular);
                    setVentaAAnular(null);
                    setToastMessage({ title: 'Venta anulada y stock restaurado', type: 'success' });
                  } catch (err) {
                    setToastMessage({ title: err instanceof Error ? err.message : 'Error al anular la venta', type: 'error' });
                  } finally {
                    setIsAnulando(false);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl font-bold bg-peligro text-white hover:scale-105 active:scale-95 transition-all text-sm flex items-center justify-center gap-1.5"
              >
                {isAnulando ? 'Anulando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Detalles de Venta */}
      <DetalleVentaModal isOpen={modalDetalleOpen} onClose={() => { setModalDetalleOpen(false); setSelectedVentaDetalle(null); }} venta={selectedVentaDetalle} tasaBCV={tasaBCV} />

      {/* Toast Notification */}
      <Toast mensaje={toastMessage} />
    </>
  );
}
