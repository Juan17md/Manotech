'use client';

import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  FileText,
  MapPin,
  Phone,
  Search,
  ShoppingBag,
  UserRound,
  Users,
} from 'lucide-react';
import { useTienda } from '@/context/TiendaContext';
import { construirResumenClientes, normalizarCedula, normalizarNombre } from '@/utils/clientes';

const CLIENTES_POR_PAGINA = 12;

const formatearFecha = (isoString?: string | null) => {
  if (!isoString) return 'Sin compras';
  const fecha = new Date(isoString);
  if (Number.isNaN(fecha.getTime())) return 'Sin compras';
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(fecha);
};

const formatearMonto = (monto: number) =>
  `$${monto.toFixed(2)}`;

const obtenerIniciales = (nombre: string) => {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
};

export default function ClientesPage() {
  const { clientes, ventas } = useTienda();
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(1);

  const resumen = useMemo(
    () => construirResumenClientes(clientes, ventas),
    [clientes, ventas]
  );

  const metricas = useMemo(() => {
    const comprasTotales = resumen.reduce((acc, item) => acc + item.totalCompras, 0);
    const montoTotal = resumen.reduce((acc, item) => acc + item.montoTotalCompras, 0);

    return {
      totalClientes: resumen.length,
      comprasTotales,
      montoTotal,
      ticketPromedio: comprasTotales > 0 ? montoTotal / comprasTotales : 0,
    };
  }, [resumen]);

  const clientesFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    if (!termino) return resumen;

    const terminoNombre = normalizarNombre(termino);
    const terminoCedula = normalizarCedula(termino);

    return resumen.filter(({ cliente }) =>
      cliente.nombre.toLowerCase().includes(termino) ||
      (terminoNombre.length > 0 && normalizarNombre(cliente.nombre).includes(terminoNombre)) ||
      (cliente.cedula ?? '').toLowerCase().includes(termino) ||
      (terminoCedula.length > 0 && normalizarCedula(cliente.cedula).includes(terminoCedula)) ||
      (cliente.telefono ?? '').toLowerCase().includes(termino) ||
      (cliente.direccion ?? '').toLowerCase().includes(termino)
    );
  }, [resumen, busqueda]);

  const totalPaginas = Math.max(1, Math.ceil(clientesFiltrados.length / CLIENTES_POR_PAGINA));
  const paginaActual = Math.min(pagina, totalPaginas);
  const indiceInicial = (paginaActual - 1) * CLIENTES_POR_PAGINA;
  const clientesVisibles = clientesFiltrados.slice(
    indiceInicial,
    indiceInicial + CLIENTES_POR_PAGINA
  );

  const handleBusqueda = (valor: string) => {
    setBusqueda(valor);
    setPagina(1);
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-titulos font-bold text-2xl sm:text-3xl text-texto-primario">
            Cartera de Clientes
          </h2>
          <p className="text-texto-secundario mt-1 text-sm sm:text-base">
            Clientes registrados automáticamente con cada venta.
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
        <div className="glass-panel p-4 sm:p-5 rounded-2xl flex items-center justify-between hover:-translate-y-1 hover:shadow-xl hover:shadow-acento-primario/10 transition-all duration-300">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm text-texto-secundario font-medium">Clientes</p>
            <h3 className="font-cifras font-bold text-2xl sm:text-3xl text-texto-primario mt-1">
              {metricas.totalClientes}
            </h3>
          </div>
          <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-acento-primario/10 text-acento-primario flex items-center justify-center shrink-0 ml-3">
            <Users size={22} />
          </div>
        </div>

        <div className="glass-panel p-4 sm:p-5 rounded-2xl flex items-center justify-between hover:-translate-y-1 hover:shadow-xl hover:shadow-acento-primario/10 transition-all duration-300">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm text-texto-secundario font-medium">Compras</p>
            <h3 className="font-cifras font-bold text-2xl sm:text-3xl text-texto-primario mt-1">
              {metricas.comprasTotales}
            </h3>
          </div>
          <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-exito/10 text-exito flex items-center justify-center shrink-0 ml-3">
            <ShoppingBag size={22} />
          </div>
        </div>

        <div className="glass-panel p-4 sm:p-5 rounded-2xl flex items-center justify-between hover:-translate-y-1 hover:shadow-xl hover:shadow-acento-primario/10 transition-all duration-300">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm text-texto-secundario font-medium">Monto acumulado</p>
            <h3 className="font-cifras font-bold text-2xl sm:text-3xl text-exito mt-1 truncate">
              {formatearMonto(metricas.montoTotal)}
            </h3>
          </div>
          <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-exito/10 text-exito flex items-center justify-center shrink-0 ml-3">
            <CircleDollarSign size={22} />
          </div>
        </div>

        <div className="glass-panel p-4 sm:p-5 rounded-2xl flex items-center justify-between hover:-translate-y-1 hover:shadow-xl hover:shadow-acento-primario/10 transition-all duration-300">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm text-texto-secundario font-medium">Ticket promedio</p>
            <h3 className="font-cifras font-bold text-2xl sm:text-3xl text-texto-primario mt-1 truncate">
              {formatearMonto(metricas.ticketPromedio)}
            </h3>
          </div>
          <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-acento-aviso/10 text-acento-aviso flex items-center justify-center shrink-0 ml-3">
            <UserRound size={22} />
          </div>
        </div>
      </div>

      {/* Búsqueda */}
      <div className="glass-panel p-2 rounded-xl flex">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-texto-secundario">
            <Search size={18} />
          </div>
          <input
            type="text"
            placeholder="Buscar por nombre, cédula, teléfono o dirección..."
            value={busqueda}
            onChange={evento => handleBusqueda(evento.target.value)}
            className="w-full bg-transparent text-texto-primario pl-11 pr-4 py-3 min-h-[44px] rounded-lg focus:outline-none focus:bg-superficie-hover transition-colors text-sm sm:text-base"
          />
        </div>
      </div>

      {resumen.length === 0 ? (
        <div className="glass-panel p-8 rounded-2xl flex flex-col items-center justify-center text-center">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-superficie-hover flex items-center justify-center text-texto-secundario mb-4">
            <Users size={28} />
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-texto-primario">La cartera está vacía</h3>
          <p className="text-texto-secundario mt-2 text-sm sm:text-base max-w-md">
            Los clientes se agregarán automáticamente cuando registres una venta con nombre o cédula.
          </p>
        </div>
      ) : clientesFiltrados.length === 0 ? (
        <p className="text-center text-texto-secundario py-8 text-sm">
          No se encontraron clientes para &quot;{busqueda}&quot;.
        </p>
      ) : (
        <>
          {/* Vista móvil: tarjetas */}
          <div className="flex flex-col gap-3 md:hidden">
            {clientesVisibles.map(({ cliente, registrado, totalCompras, montoTotalCompras, ultimaCompra }) => (
              <div key={cliente.id} className="glass-panel p-4 rounded-xl flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-acento-primario/10 text-acento-primario flex items-center justify-center font-titulos font-bold text-sm shrink-0">
                      {obtenerIniciales(cliente.nombre)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <h4 className="font-bold text-texto-primario text-sm leading-tight truncate">
                          {cliente.nombre}
                        </h4>
                        {!registrado && (
                          <span
                            title="Cliente detectado en ventas anteriores; se registrará en su próxima compra."
                            className="px-1.5 py-0.5 rounded bg-acento-aviso/10 text-acento-aviso text-[9px] font-bold uppercase tracking-wide shrink-0"
                          >
                            Histórico
                          </span>
                        )}
                      </div>
                      {cliente.cedula && (
                        <p className="text-[11px] text-texto-secundario mt-0.5 flex items-center gap-1">
                          <FileText size={10} />
                          {cliente.cedula}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] text-texto-secundario uppercase tracking-wider">Acumulado</p>
                    <p className="font-cifras font-bold text-exito text-base">
                      {formatearMonto(montoTotalCompras)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-texto-secundario">
                  {cliente.telefono && (
                    <span className="flex items-center gap-1.5">
                      <Phone size={11} />
                      {cliente.telefono}
                    </span>
                  )}
                  {cliente.direccion && (
                    <span className="flex items-center gap-1.5 min-w-0">
                      <MapPin size={11} className="shrink-0" />
                      <span className="truncate">{cliente.direccion}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-borde-sutil/70 pt-2.5 text-[11px] text-texto-secundario">
                  <span className="flex items-center gap-1.5">
                    <ShoppingBag size={11} />
                    <span className="font-cifras font-bold text-texto-primario">{totalCompras}</span>
                    {totalCompras === 1 ? 'compra' : 'compras'}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Calendar size={11} />
                    {formatearFecha(ultimaCompra)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Vista escritorio: tabla */}
          <div className="hidden md:block glass-panel rounded-xl overflow-hidden border border-borde-sutil">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-borde-sutil bg-superficie-hover text-[11px] font-bold uppercase tracking-wider text-texto-secundario">
                    <th className="py-4 px-4">Cliente</th>
                    <th className="py-4 px-4">Contacto</th>
                    <th className="py-4 px-4 text-center">Compras</th>
                    <th className="py-4 px-4 text-right">Total comprado</th>
                    <th className="py-4 px-4">Última compra</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde-sutil/70 text-sm">
                  {clientesVisibles.map(({ cliente, registrado, totalCompras, montoTotalCompras, ultimaCompra }) => (
                    <tr key={cliente.id} className="hover:bg-superficie-hover transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-acento-primario/10 text-acento-primario flex items-center justify-center font-titulos font-bold text-xs shrink-0">
                            {obtenerIniciales(cliente.nombre)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-texto-primario truncate">{cliente.nombre}</p>
                              {!registrado && (
                                <span
                                  title="Cliente detectado en ventas anteriores; se registrará en su próxima compra."
                                  className="px-1.5 py-0.5 rounded bg-acento-aviso/10 text-acento-aviso text-[9px] font-bold uppercase tracking-wide shrink-0"
                                >
                                  Histórico
                                </span>
                              )}
                            </div>
                            {cliente.cedula && (
                              <p className="text-[11px] text-texto-secundario mt-0.5 font-cifras">
                                {cliente.cedula}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-xs text-texto-secundario space-y-0.5">
                          {cliente.telefono && (
                            <p className="flex items-center gap-1.5">
                              <Phone size={11} />
                              {cliente.telefono}
                            </p>
                          )}
                          {cliente.direccion && (
                            <p className="flex items-center gap-1.5 min-w-0">
                              <MapPin size={11} className="shrink-0" />
                              <span className="truncate max-w-[220px]">{cliente.direccion}</span>
                            </p>
                          )}
                          {!cliente.telefono && !cliente.direccion && (
                            <span className="italic text-texto-secundario/60">Sin datos de contacto</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center font-cifras font-bold text-texto-primario">
                        {totalCompras}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span className="font-cifras font-bold text-exito">
                          {formatearMonto(montoTotalCompras)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-texto-secundario whitespace-nowrap">
                        {formatearFecha(ultimaCompra)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Paginación */}
          {totalPaginas > 1 && (
            <div className="flex items-center justify-between glass-panel p-4 rounded-xl mt-2">
              <p className="text-xs sm:text-sm text-texto-secundario">
                Mostrando{' '}
                <span className="font-bold text-texto-primario">{indiceInicial + 1}</span> a{' '}
                <span className="font-bold text-texto-primario">
                  {Math.min(indiceInicial + CLIENTES_POR_PAGINA, clientesFiltrados.length)}
                </span>{' '}
                de <span className="font-bold text-texto-primario">{clientesFiltrados.length}</span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPagina(Math.max(1, paginaActual - 1))}
                  disabled={paginaActual === 1}
                  aria-label="Página anterior"
                  className="p-2 rounded-lg bg-superficie-hover text-texto-primario hover:bg-superficie-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft size={18} />
                </button>
                <div className="text-sm font-medium text-texto-primario px-2">
                  {paginaActual} / {totalPaginas}
                </div>
                <button
                  onClick={() => setPagina(Math.min(totalPaginas, paginaActual + 1))}
                  disabled={paginaActual === totalPaginas}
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
  );
}
