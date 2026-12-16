'use client';

import { useState, useMemo, useEffect } from 'react';
import { useTienda } from '@/context/TiendaContext';
import { CierreCaja, MetodoPago, RetiroCaja } from '@/types';
import {
  Wallet, TrendingUp, TrendingDown, Plus, Trash2, ClipboardCheck,
  ChevronLeft, ChevronRight, ArrowDownRight, Minus, Receipt, SlidersHorizontal, CalendarDays,
} from 'lucide-react';
import {
  getInicioSemana, getInicioSemanaMasAntigua, getSemanaAnterior, getSemanaSiguiente, formatearSemana, esSemanaActual,
  getInicioDia, getFinDia, getDiaAnterior, getDiaSiguiente, getInicioDiaMasAntiguo, formatearDia, esDiaActual,
} from '@/utils/fechas';
import { METODOS_PAGO, METODO_COLORS, calcularResumenCaja, calcularResumenCajaTotal, calcularResumenCajaDiario, aplicarSaldosIniciales, nombreMetodo } from '@/utils/caja';
import BotonExportar from '@/components/shared/BotonExportar';
import ModalRetiro from '@/components/caja/ModalRetiro';
import ModalSaldosIniciales from '@/components/caja/ModalSaldosIniciales';
import ModalCalendario from '@/components/caja/ModalCalendario';
import ModalCierre from '@/components/caja/ModalCierre';
import HistorialCierres from '@/components/caja/HistorialCierres';
import Toast, { MensajeToast } from '@/components/shared/Toast';
import { exportarCierreExcel } from '@/utils/exportExcel';
import { exportarCierrePdf } from '@/utils/exportPdf';

export default function CajaPage() {
  const { ventas, retiros, gastos, cierres, saldosIniciales, tasaBCV, eliminarRetiro } = useTienda();

  const [semanaSeleccionada, setSemanaSeleccionada] = useState(() => getInicioSemana(new Date()));
  const [modoSaldo, setModoSaldo] = useState<'diario' | 'semanal' | 'total'>('semanal');
  const [diaSeleccionado, setDiaSeleccionado] = useState(() => getInicioDia(new Date()));
  const [modalCalendarioOpen, setModalCalendarioOpen] = useState(false);
  const [modalRetiroOpen, setModalRetiroOpen] = useState(false);
  const [modalSaldosOpen, setModalSaldosOpen] = useState(false);
  const [modalCierreOpen, setModalCierreOpen] = useState(false);
  const [cierreSeleccionado, setCierreSeleccionado] = useState<CierreCaja | null>(null);
  const [retiroAEliminar, setRetiroAEliminar] = useState<RetiroCaja | null>(null);
  const [isEliminando, setIsEliminando] = useState(false);
  const [toastMessage, setToastMessage] = useState<MensajeToast | null>(null);

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const semanaAnterior = () => setSemanaSeleccionada(s => getSemanaAnterior(s));
  const semanaSiguiente = () => setSemanaSeleccionada(s => getSemanaSiguiente(s));
  const irSemanaActual = () => setSemanaSeleccionada(getInicioSemana(new Date()));

  const diaAnterior = () => setDiaSeleccionado(d => getDiaAnterior(d));
  const diaSiguiente = () => setDiaSeleccionado(d => getDiaSiguiente(d));
  const irDiaActual = () => setDiaSeleccionado(getInicioDia(new Date()));

  const inicioSemana = useMemo(() => getInicioSemana(semanaSeleccionada), [semanaSeleccionada]);
  const claveSemana = inicioSemana.toISOString();

  const resumen = useMemo(() => {
    const finSemana = new Date(inicioSemana);
    finSemana.setDate(finSemana.getDate() + 7);
    return calcularResumenCaja(ventas, retiros, gastos, inicioSemana, finSemana);
  }, [ventas, retiros, gastos, inicioSemana]);

  const resumenTotal = useMemo(
    () => calcularResumenCajaTotal(ventas, retiros, gastos),
    [ventas, retiros, gastos]
  );

  const resumenDiario = useMemo(
    () => calcularResumenCajaDiario(ventas, getInicioDia(diaSeleccionado), getFinDia(diaSeleccionado)),
    [ventas, diaSeleccionado]
  );

  const resumenVisible = useMemo(() => {
    if (modoSaldo === 'total') return aplicarSaldosIniciales(resumenTotal, saldosIniciales);
    if (modoSaldo === 'diario') return resumenDiario;
    return resumen;
  }, [modoSaldo, resumenTotal, resumenDiario, resumen, saldosIniciales]);

  const cierreDeSemana = useMemo(
    () => cierres.find(c => c.semanaInicio === claveSemana) ?? null,
    [cierres, claveSemana]
  );

  const retirosDeSemana = useMemo(() => {
    const fin = new Date(inicioSemana);
    fin.setDate(fin.getDate() + 7);
    return retiros.filter(r => {
      const fecha = new Date(r.fecha);
      return fecha >= inicioSemana && fecha < fin;
    });
  }, [retiros, inicioSemana]);

  const inicioSemanaMasAntigua = useMemo(
    () => getInicioSemanaMasAntigua([
      ...ventas.map(v => v.fecha),
      ...retiros.map(r => r.fecha),
      ...gastos.map(g => g.fecha),
      ...cierres.map(c => c.semanaInicio),
    ]),
    [ventas, retiros, gastos, cierres]
  );

  const esInicioDelHistorial = inicioSemanaMasAntigua !== null && inicioSemana <= inicioSemanaMasAntigua;

  const diaMasAntiguo = useMemo(
    () => getInicioDiaMasAntiguo([
      ...ventas.map(v => v.fecha),
      ...retiros.map(r => r.fecha),
      ...gastos.map(g => g.fecha),
      ...cierres.map(c => c.semanaInicio),
    ]),
    [ventas, retiros, gastos, cierres]
  );

  const esInicioDelHistorialDiario =
    diaMasAntiguo !== null && diaSeleccionado.getTime() <= diaMasAntiguo.getTime();

  const esDiaSeleccionadoActual = esDiaActual(diaSeleccionado);

  const noEsSemanaActual = !esSemanaActual(semanaSeleccionada);

  const abrirCierreNuevo = () => {
    setCierreSeleccionado(null);
    setModalCierreOpen(true);
  };

  const abrirCierreExistente = (cierre: CierreCaja) => {
    setSemanaSeleccionada(new Date(cierre.semanaInicio));
    setCierreSeleccionado(cierre);
    setModalCierreOpen(true);
  };

  const confirmarEliminarRetiro = async () => {
    if (!retiroAEliminar) return;
    setIsEliminando(true);
    try {
      await eliminarRetiro(retiroAEliminar.id);
      setRetiroAEliminar(null);
      setToastMessage({ title: 'Retiro eliminado con éxito', type: 'success' });
    } catch (error) {
      console.error("Error eliminando retiro:", error);
      setToastMessage({ title: 'Error al eliminar el retiro', type: 'error' });
    } finally {
      setIsEliminando(false);
    }
  };

  const handleExportarExcel = async () => {
    if (!cierreDeSemana) return;
    try {
      const texto = formatearSemana(semanaSeleccionada);
      await exportarCierreExcel(cierreDeSemana, tasaBCV, `Cierre_Caja_${texto.replace(/\s+/g, '_')}`);
      setToastMessage({ title: 'Cierre exportado a Excel con éxito', type: 'success' });
    } catch (error) {
      console.error("Error exportando cierre a Excel:", error);
      setToastMessage({ title: 'Error al exportar el cierre', type: 'error' });
    }
  };

  const handleExportarPdf = async () => {
    if (!cierreDeSemana) return;
    try {
      const texto = formatearSemana(semanaSeleccionada);
      await exportarCierrePdf(cierreDeSemana, texto, tasaBCV, `Cierre_Caja_${texto.replace(/\s+/g, '_')}`);
      setToastMessage({ title: 'Cierre exportado a PDF con éxito', type: 'success' });
    } catch (error) {
      console.error("Error exportando cierre a PDF:", error);
      setToastMessage({ title: 'Error al exportar el cierre', type: 'error' });
    }
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Cabecera y Botones de Acción */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-titulos font-bold text-2xl sm:text-3xl text-texto-primario">Caja</h2>
          <p className="text-texto-secundario mt-1 text-sm sm:text-base">
            Saldo disponible por método de pago y cierres dominicales.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <BotonExportar
            onExportarExcel={handleExportarExcel}
            onExportarPdf={handleExportarPdf}
            texto="Cierre"
            disabled={!cierreDeSemana}
          />

          <button
            onClick={() => setModalRetiroOpen(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-acento-aviso text-fondo-principal font-bold px-3 sm:px-5 py-3 rounded-xl shadow-lg shadow-acento-aviso/20 hover:scale-105 active:scale-95 transition-all min-h-[44px] text-sm sm:text-base"
          >
            <ArrowDownRight size={18} />
            <span className="hidden sm:inline">Registrar Retiro</span>
            <span className="sm:hidden">Retiro</span>
          </button>

          <button
            onClick={abrirCierreNuevo}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-acento-primario text-fondo-principal font-bold px-3 sm:px-5 py-3 rounded-xl shadow-lg shadow-acento-primario/20 hover:scale-105 active:scale-95 transition-all min-h-[44px] text-sm sm:text-base"
          >
            <ClipboardCheck size={18} />
            <span className="hidden sm:inline">{cierreDeSemana ? 'Ver / Editar Cierre' : 'Realizar Cierre'}</span>
            <span className="sm:hidden">Cierre</span>
          </button>
        </div>
      </div>

      {/* Selector de Semana */}
      <div className="flex items-center justify-between glass-panel px-4 py-3 rounded-xl">
        <button
          onClick={semanaAnterior}
          disabled={esInicioDelHistorial}
          className="p-2 rounded-lg hover:bg-superficie-hover text-texto-secundario hover:text-texto-primario transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="Semana anterior"
        >
          <ChevronLeft size={20} />
        </button>

        <div className="flex flex-col items-center gap-1">
          {!noEsSemanaActual && (
            <span className="text-[10px] font-bold text-exito bg-exito/10 px-2 py-0.5 rounded-md tracking-wide">Semana Actual</span>
          )}
          {esInicioDelHistorial && (
            <span className="text-[10px] font-bold text-texto-secundario bg-superficie-hover border border-borde-sutil px-2 py-0.5 rounded-md tracking-wide">Inicio del historial</span>
          )}
          <span className="font-titulos font-bold text-base text-texto-primario">{formatearSemana(semanaSeleccionada)}</span>
          {noEsSemanaActual && (
            <button
              onClick={irSemanaActual}
              className="text-[10px] font-bold text-acento-primario bg-acento-primario/10 px-2.5 py-1 rounded-md hover:bg-acento-primario/20 transition-colors tracking-wide"
            >
              ← Volver a Semana Actual
            </button>
          )}
        </div>

        <button
          onClick={semanaSiguiente}
          disabled={esSemanaActual(semanaSeleccionada)}
          className="p-2 rounded-lg hover:bg-superficie-hover text-texto-secundario hover:text-texto-primario transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="Semana siguiente"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* Estado del Cierre de la Semana */}
      <div className={`glass-panel px-4 py-3 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 border ${
        cierreDeSemana ? 'border-exito/20' : 'border-acento-aviso/20'
      }`}>
        <div className="flex items-center gap-3 min-w-0">
          <div className={`p-2.5 rounded-xl shrink-0 ${
            cierreDeSemana ? 'bg-exito/10 text-exito' : 'bg-acento-aviso/10 text-acento-aviso'
          }`}>
            {cierreDeSemana ? <ClipboardCheck size={20} /> : <Minus size={20} />}
          </div>
          <div className="min-w-0">
            {cierreDeSemana ? (
              <>
                <p className="text-sm font-bold text-exito">Cierre realizado</p>
                <p className="text-xs text-texto-secundario truncate">
                  {new Date(cierreDeSemana.fechaCierre).toLocaleString('es-VE', {
                    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
                  })}
                  {' · '}
                  {cierreDeSemana.registradoPorEmail ?? '—'}
                  {' · '}
                  Diferencia: {cierreDeSemana.totalDiferencia === 0 ? '$0.00' : `${cierreDeSemana.totalDiferencia > 0 ? '+' : ''}$${cierreDeSemana.totalDiferencia.toFixed(2)}`}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-bold text-acento-aviso">Cierre pendiente</p>
                <p className="text-xs text-texto-secundario">Esta semana aún no tiene cierre registrado.</p>
              </>
            )}
          </div>
        </div>
        <button
          onClick={() => cierreDeSemana ? abrirCierreExistente(cierreDeSemana) : abrirCierreNuevo()}
          className="flex-none px-4 py-2 rounded-xl text-sm font-bold bg-acento-primario/10 text-acento-primario hover:bg-acento-primario/20 transition-colors"
        >
          {cierreDeSemana ? 'Ver / Editar' : 'Realizar ahora'}
        </button>
      </div>

      {/* Grid de KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
        <div className="glass-panel p-5 md:p-6 rounded-2xl">
          <div className="flex items-start justify-between">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-texto-secundario mb-1">Ventas de la Semana</p>
              <h3 className="font-cifras font-bold text-xl sm:text-2xl text-exito truncate">
                ${resumen.totalVentas.toFixed(2)}
              </h3>
            </div>
            <div className="p-2.5 sm:p-3 rounded-xl bg-exito/10 text-exito shrink-0 ml-3">
              <TrendingUp size={18} />
            </div>
          </div>
        </div>

        <div className="glass-panel p-5 md:p-6 rounded-2xl">
          <div className="flex items-start justify-between">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-texto-secundario mb-1">Retiros de la Semana</p>
              <h3 className="font-cifras font-bold text-xl sm:text-2xl text-acento-aviso truncate">
                ${resumen.totalRetiros.toFixed(2)}
              </h3>
            </div>
            <div className="p-2.5 sm:p-3 rounded-xl bg-acento-aviso/10 text-acento-aviso shrink-0 ml-3">
              <TrendingDown size={18} />
            </div>
          </div>
        </div>

        <div className="glass-panel p-5 md:p-6 rounded-2xl">
          <div className="flex items-start justify-between">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-texto-secundario mb-1">Gastos de la Semana</p>
              <h3 className="font-cifras font-bold text-xl sm:text-2xl text-peligro truncate">
                ${resumen.totalGastos.toFixed(2)}
              </h3>
            </div>
            <div className="p-2.5 sm:p-3 rounded-xl bg-peligro/10 text-peligro shrink-0 ml-3">
              <Receipt size={18} />
            </div>
          </div>
        </div>

      </div>

      {/* Tarjetas por Método de Pago */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-titulos font-bold text-lg text-texto-primario">Saldo por Método de Pago</h3>
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={() => setModalSaldosOpen(true)}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-xl text-sm font-bold bg-acento-primario/10 text-acento-primario hover:bg-acento-primario/20 transition-colors min-h-[44px]"
            >
              <SlidersHorizontal size={16} />
              Definir
            </button>
            <div className="p-1 glass-panel rounded-xl flex shrink-0">
              <button
                onClick={() => setModoSaldo('total')}
                className={`px-3 sm:px-5 py-2 rounded-lg text-sm font-bold transition-all duration-300 ${
                  modoSaldo === 'total'
                    ? 'bg-acento-primario text-white shadow-md shadow-acento-primario/20'
                    : 'text-texto-secundario hover:text-texto-primario hover:bg-superficie-hover'
                }`}
              >
                Total
              </button>
              <button
                onClick={() => setModoSaldo('semanal')}
                className={`px-3 sm:px-5 py-2 rounded-lg text-sm font-bold transition-all duration-300 ${
                  modoSaldo === 'semanal'
                    ? 'bg-acento-primario text-white shadow-md shadow-acento-primario/20'
                    : 'text-texto-secundario hover:text-texto-primario hover:bg-superficie-hover'
                }`}
              >
                Semanal
              </button>
              <button
                onClick={() => setModoSaldo('diario')}
                className={`px-3 sm:px-5 py-2 rounded-lg text-sm font-bold transition-all duration-300 ${
                  modoSaldo === 'diario'
                    ? 'bg-acento-primario text-white shadow-md shadow-acento-primario/20'
                    : 'text-texto-secundario hover:text-texto-primario hover:bg-superficie-hover'
                }`}
              >
                Diario
              </button>
            </div>
          </div>
        </div>

        {modoSaldo === 'diario' && (
          <div className="glass-panel px-4 py-3 rounded-xl flex items-center justify-between gap-2">
            <button
              onClick={diaAnterior}
              disabled={esInicioDelHistorialDiario}
              className="p-2 rounded-lg hover:bg-superficie-hover text-texto-secundario hover:text-texto-primario transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              aria-label="Día anterior"
            >
              <ChevronLeft size={20} />
            </button>

            <div className="flex flex-col items-center gap-1 min-w-0">
              {esDiaSeleccionadoActual && (
                <span className="text-[10px] font-bold text-exito bg-exito/10 px-2 py-0.5 rounded-md tracking-wide">Día Actual</span>
              )}
              <span className="font-titulos font-bold text-sm sm:text-base text-texto-primario capitalize text-center">
                {formatearDia(diaSeleccionado)}
              </span>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={() => setModalCalendarioOpen(true)}
                  className="flex items-center gap-1 text-[10px] font-bold text-acento-primario bg-acento-primario/10 px-2.5 py-1 rounded-md hover:bg-acento-primario/20 transition-colors tracking-wide"
                >
                  <CalendarDays size={12} /> Elegir día
                </button>
                {!esDiaSeleccionadoActual && (
                  <button
                    onClick={irDiaActual}
                    className="text-[10px] font-bold text-acento-primario bg-acento-primario/10 px-2.5 py-1 rounded-md hover:bg-acento-primario/20 transition-colors tracking-wide"
                  >
                    ← Volver a Hoy
                  </button>
                )}
              </div>
            </div>

            <button
              onClick={diaSiguiente}
              disabled={esDiaSeleccionadoActual}
              className="p-2 rounded-lg hover:bg-superficie-hover text-texto-secundario hover:text-texto-primario transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              aria-label="Día siguiente"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        )}

        <div className="glass-panel p-5 md:p-6 rounded-2xl">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-texto-secundario mb-1">
                {modoSaldo === 'diario' ? 'Ingresos del Día' : 'Saldo Total Actual'}
              </p>
              <h3 className="font-cifras font-bold text-2xl sm:text-3xl text-texto-primario truncate">
                ${resumenVisible.totalSaldo.toFixed(2)}
              </h3>
              <p className="text-[11px] text-texto-secundario mt-1">
                Suma de todos los métodos · {modoSaldo === 'total' ? 'Total' : modoSaldo === 'diario' ? 'Diario' : 'Semanal'}
              </p>
            </div>
            <div className="p-3 sm:p-4 rounded-xl bg-acento-primario/10 text-acento-primario shrink-0">
              <Wallet size={24} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
          {(['Punto', 'Pago Móvil', 'Transferencia', 'Binance', 'Efectivo', 'Zelle'] as MetodoPago[]).map(metodo => {
            const { value, label } = METODOS_PAGO.find(m => m.value === metodo) ?? { value: metodo, label: metodo };
            const ventasMetodo = resumenVisible.ventas[value] ?? 0;
            const retirosMetodo = resumenVisible.retiros[value] ?? 0;
            const gastosMetodo = resumenVisible.gastos[value] ?? 0;
            const saldoMetodo = resumenVisible.saldo[value] ?? 0;
            const saldoInicialMetodo = saldosIniciales[value] ?? 0;
            const sinMovimiento = ventasMetodo === 0 && retirosMetodo === 0 && gastosMetodo === 0
              && (modoSaldo !== 'total' || saldoInicialMetodo === 0);
            const esMetodoBolivares = value === 'Pago Móvil' || value === 'Transferencia' || value === 'Punto';
            return (
              <div key={value} className={`glass-panel p-5 rounded-2xl transition-all duration-300 ${sinMovimiento ? 'opacity-60' : ''}`}>
                <div className="flex items-center gap-2.5 mb-3">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: METODO_COLORS[value] }} />
                  <h4 className="text-sm font-bold text-texto-primario">{label}</h4>
                </div>
                <p className="font-cifras font-bold text-2xl text-texto-primario mb-3">
                  ${saldoMetodo.toFixed(2)}
                </p>
                {modoSaldo === 'total' && saldoInicialMetodo > 0 && (
                  <p className="text-[11px] text-texto-secundario -mt-2 mb-3">
                    Incluye ${saldoInicialMetodo.toFixed(2)} de saldo inicial
                  </p>
                )}
                {esMetodoBolivares && tasaBCV && (
                  <p className="font-cifras font-bold text-lg text-texto-secundario -mt-2 mb-3">
                    Bs. {new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(saldoMetodo * tasaBCV)}
                  </p>
                )}
                <div className="flex flex-col gap-1 text-xs">
                  <span className="flex justify-between text-texto-secundario">
                    <span className="flex items-center gap-1">
                      <TrendingUp size={12} className="text-exito" /> {modoSaldo === 'diario' ? 'Ventas del día' : 'Ventas'}
                    </span>
                    <span className="font-cifras text-exito">${ventasMetodo.toFixed(2)}</span>
                  </span>
                  {modoSaldo !== 'diario' && (
                    <>
                      <span className="flex justify-between text-texto-secundario">
                        <span className="flex items-center gap-1"><TrendingDown size={12} className="text-acento-aviso" /> Retiros</span>
                        <span className="font-cifras text-acento-aviso">-${retirosMetodo.toFixed(2)}</span>
                      </span>
                      <span className="flex justify-between text-texto-secundario">
                        <span className="flex items-center gap-1"><Receipt size={12} className="text-peligro" /> Gastos</span>
                        <span className="font-cifras text-peligro">-${gastosMetodo.toFixed(2)}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Retiros de la Semana */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-titulos font-bold text-lg text-texto-primario">Retiros de la Semana</h3>
          <button
            onClick={() => setModalRetiroOpen(true)}
            className="flex items-center gap-1.5 text-acento-primario text-sm font-medium hover:underline"
          >
            <Plus size={16} /> Nuevo retiro
          </button>
        </div>

        {retirosDeSemana.length === 0 ? (
          <div className="glass-panel p-8 rounded-2xl flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-full bg-superficie-hover flex items-center justify-center text-texto-secundario mb-3">
              <Wallet size={22} />
            </div>
            <h4 className="text-sm font-bold text-texto-primario">Sin retiros registrados</h4>
            <p className="text-xs text-texto-secundario mt-1">No hay salidas de dinero en esta semana.</p>
          </div>
        ) : (
          <div className="glass-panel rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-borde-sutil bg-superficie-hover">
                    <th className="p-4 font-medium text-xs text-texto-secundario uppercase tracking-wider">Método</th>
                    <th className="p-4 font-medium text-xs text-texto-secundario uppercase tracking-wider">Concepto</th>
                    <th className="p-4 font-medium text-xs text-texto-secundario uppercase tracking-wider">Fecha</th>
                    <th className="p-4 font-medium text-xs text-texto-secundario uppercase tracking-wider text-right">Monto</th>
                    <th className="p-4 font-medium text-xs text-texto-secundario uppercase tracking-wider text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde-sutil/70">
                  {retirosDeSemana.map(retiro => (
                    <tr key={retiro.id} className="hover:bg-superficie-hover transition-colors">
                      <td className="p-4">
                        <span className="flex items-center gap-2 text-sm font-bold text-texto-primario">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: METODO_COLORS[retiro.metodoPago] }} />
                          {nombreMetodo(retiro.metodoPago)}
                        </span>
                      </td>
                      <td className="p-4 text-sm text-texto-secundario">{retiro.concepto ?? '—'}</td>
                      <td className="p-4 text-xs text-texto-secundario">
                        {new Date(retiro.fecha).toLocaleString('es-VE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="p-4 text-sm font-cifras font-bold text-acento-aviso text-right">
                        -${retiro.monto.toFixed(2)}
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => setRetiroAEliminar(retiro)}
                          className="p-2 rounded-lg text-texto-secundario hover:text-peligro hover:bg-peligro/10 transition-colors"
                          aria-label={`Eliminar retiro de ${nombreMetodo(retiro.metodoPago)}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-borde-sutil bg-superficie-hover">
                    <td colSpan={3} className="p-4 text-sm font-bold text-texto-primario text-right">Total Retiros</td>
                    <td className="p-4 text-sm font-cifras font-bold text-acento-aviso text-right">
                      -${resumen.totalRetiros.toFixed(2)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Historial de Cierres */}
      <div className="space-y-3">
        <h3 className="font-titulos font-bold text-lg text-texto-primario">Historial de Cierres</h3>
        <HistorialCierres cierres={cierres} onSeleccionar={abrirCierreExistente} />
      </div>

      {/* Modal de Confirmación de Eliminación de Retiro */}
      {retiroAEliminar && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-superficie w-full max-w-sm rounded-3xl border border-[var(--glass-border)] shadow-[var(--glass-shadow)] p-6 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 rounded-full bg-peligro/10 text-peligro flex items-center justify-center">
                <Trash2 size={24} />
              </div>
              <h3 className="font-titulos text-lg font-bold text-texto-primario">¿Eliminar este retiro?</h3>
              <p className="text-xs text-texto-secundario leading-relaxed">
                Se eliminará el retiro de <b className="text-texto-primario">${retiroAEliminar.monto.toFixed(2)}</b> por{' '}
                <b className="text-texto-primario">{nombreMetodo(retiroAEliminar.metodoPago)}</b>. Esta acción no se puede deshacer.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={isEliminando}
                onClick={() => setRetiroAEliminar(null)}
                className="flex-1 py-2.5 rounded-xl font-medium text-texto-primario bg-[var(--glass-bg)] hover:bg-[var(--glass-border)] border border-[var(--glass-border)] transition-colors text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isEliminando}
                onClick={confirmarEliminarRetiro}
                className="flex-1 py-2.5 rounded-xl font-bold bg-peligro text-white hover:scale-105 active:scale-95 transition-all text-sm flex items-center justify-center gap-1.5"
              >
                {isEliminando ? 'Eliminando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modales */}
      <ModalRetiro isOpen={modalRetiroOpen} onClose={() => setModalRetiroOpen(false)} onNotify={setToastMessage} />
      {modalSaldosOpen && (
        <ModalSaldosIniciales isOpen onClose={() => setModalSaldosOpen(false)} onNotify={setToastMessage} />
      )}
      {modalCalendarioOpen && (
        <ModalCalendario
          isOpen
          fechaSeleccionada={diaSeleccionado}
          fechaMinima={diaMasAntiguo}
          fechaMaxima={getInicioDia(new Date())}
          onSeleccionar={setDiaSeleccionado}
          onClose={() => setModalCalendarioOpen(false)}
        />
      )}
      <ModalCierre
        key={`${cierreSeleccionado?.id ?? 'nuevo'}-${modalCierreOpen ? 'abierto' : 'cerrado'}`}
        isOpen={modalCierreOpen}
        onClose={() => { setModalCierreOpen(false); setCierreSeleccionado(null); }}
        onNotify={setToastMessage}
        semanaInicio={getInicioSemana(semanaSeleccionada)}
        resumen={resumen}
        cierreExistente={cierreSeleccionado}
      />

      {/* Toast Notification */}
      <Toast mensaje={toastMessage} />
    </div>
  );
}
