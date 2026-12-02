import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatUSD, formatBs, formatFecha } from '../utils/formatters';
import {
  METODOS_ARQUEO,
  obtenerTurnoAbierto,
  abrirTurnoCaja,
  calcularArqueoTurno,
  cerrarTurnoCaja,
  listarHistorialTurnos,
} from '../services/cierreCajaService';
import ModalAperturaCaja from '../components/caja/ModalAperturaCaja';
import ArqueoMetodosGrid from '../components/caja/ArqueoMetodosGrid';
import HistorialCierresTable from '../components/caja/HistorialCierresTable';
import {
  HiOutlineCalculator,
  HiOutlineLockOpen,
  HiOutlineLockClosed,
  HiOutlineArrowPath,
  HiOutlineCheckBadge,
} from 'react-icons/hi2';

export default function CierreCaja() {
  const { profile, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [turnoAbierto, setTurnoAbierto] = useState(null);
  const [arqueo, setArqueo] = useState(null);
  const [historial, setHistorial] = useState([]);
  const [tasaHoy, setTasaHoy] = useState(null);

  const [showApertura, setShowApertura] = useState(false);
  const [declarados, setDeclarados] = useState({});
  const [observaciones, setObservaciones] = useState('');

  const cargarEstadoCaja = useCallback(async () => {
    if (!profile?.id) return;
    setLoading(true);
    try {
      const [{ data: tasaData }, turno, hist] = await Promise.all([
        supabase
          .from('tasas_cambio')
          .select('*')
          .order('fecha_registro', { ascending: false })
          .limit(1)
          .maybeSingle(),
        obtenerTurnoAbierto(profile.id, isAdmin),
        listarHistorialTurnos({ limit: 25 }),
      ]);

      setTasaHoy(tasaData);
      setTurnoAbierto(turno);
      setHistorial(hist);

      const ahora = new Date();
      const inicioDia = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).toISOString();
      const fechaDesde = turno ? turno.fecha_apertura : inicioDia;
      const fechaHasta = ahora.toISOString();

      const calc = await calcularArqueoTurno({
        fechaDesde,
        fechaHasta,
        cajeroId: turno?.cajero_id || profile.id,
        isAdmin: isAdmin && !turno?.cajero_id,
        fondoInicialUsd: turno?.fondo_inicial_usd || 0,
        fondoInicialBs: turno?.fondo_inicial_bs || 0,
        tasaActual: Number(tasaData?.tasa_usd_bs || 0),
      });

      setArqueo(calc);
    } catch (err) {
      console.error('Error cargando cierre de caja:', err);
      toast.error('Error al cargar el estado de caja');
    } finally {
      setLoading(false);
    }
  }, [profile?.id, isAdmin]);

  useEffect(() => {
    cargarEstadoCaja();
  }, [cargarEstadoCaja]);

  async function handleAbrirTurno({ fondoInicialUsd, fondoInicialBs }) {
    setProcesando(true);
    try {
      await abrirTurnoCaja({
        cajeroId: profile.id,
        cajeroNombre: profile.nombre_completo,
        fondoInicialUsd,
        fondoInicialBs,
        tasaApertura: Number(tasaHoy?.tasa_usd_bs || 0),
      });
      toast.success('Turno de caja abierto correctamente');
      setShowApertura(false);
      setDeclarados({});
      setObservaciones('');
      await cargarEstadoCaja();
    } catch (err) {
      toast.error(err.message || 'No se pudo abrir el turno');
    } finally {
      setProcesando(false);
    }
  }

  function handleChangeDeclarado(metodoId, valor) {
    setDeclarados((prev) => ({ ...prev, [metodoId]: valor }));
  }

  function handleIgualarMetodo(metodoId, valorEsperado) {
    setDeclarados((prev) => ({ ...prev, [metodoId]: Number(valorEsperado || 0).toFixed(2) }));
  }

  function igualarTodoAlSistema() {
    if (!arqueo) return;
    const next = {};
    for (const m of METODOS_ARQUEO) {
      if (m.id === 'efectivo_usd') next[m.id] = arqueo.efectivoEsperadoCajaUSD.toFixed(2);
      else if (m.id === 'efectivo_bs') next[m.id] = arqueo.efectivoEsperadoCajaBs.toFixed(2);
      else {
        const key = m.moneda === 'usd' ? 'monto_usd' : 'monto_bs';
        next[m.id] = Number(arqueo.porMetodo?.[m.id]?.[key] || 0).toFixed(2);
      }
    }
    setDeclarados(next);
    toast.success('Montos declarados igualados al sistema');
  }

  function calcularDiferenciasGlobales() {
    if (!arqueo) return { difUsd: 0, difBs: 0 };
    let difUsd = 0;
    let difBs = 0;

    for (const m of METODOS_ARQUEO) {
      const esUSD = m.moneda === 'usd';
      const esperado =
        m.id === 'efectivo_usd'
          ? arqueo.efectivoEsperadoCajaUSD
          : m.id === 'efectivo_bs'
          ? arqueo.efectivoEsperadoCajaBs
          : Number(arqueo.porMetodo?.[m.id]?.[esUSD ? 'monto_usd' : 'monto_bs'] || 0);

      const dec = parseFloat(declarados[m.id] || 0) || 0;
      if (esUSD) difUsd += dec - esperado;
      else difBs += dec - esperado;
    }

    return {
      difUsd: parseFloat(difUsd.toFixed(2)),
      difBs: parseFloat(difBs.toFixed(2)),
    };
  }

  async function handleCerrarTurno() {
    if (!turnoAbierto || !arqueo) return;
    const { difUsd, difBs } = calcularDiferenciasGlobales();

    const confirmado = window.confirm(
      `¿Confirmar Cierre de Caja?\n\n` +
      `Ventas del turno: ${formatUSD(arqueo.totalVentasUSD)}\n` +
      `Abonos CxC cobrados: ${formatUSD(arqueo.totalAbonosCxCUSD)}\n` +
      `Diferencia USD: ${formatUSD(difUsd)} | Diferencia Bs: ${formatBs(difBs)}`
    );
    if (!confirmado) return;

    setProcesando(true);
    try {
      const declaradosNumericos = {};
      for (const m of METODOS_ARQUEO) {
        declaradosNumericos[m.id] = parseFloat(declarados[m.id] || 0) || 0;
      }

      await cerrarTurnoCaja({
        turnoId: turnoAbierto.id,
        cerradoPor: profile.id,
        tasaCierre: Number(tasaHoy?.tasa_usd_bs || 0),
        totalesSistema: arqueo,
        totalesDeclarados: declaradosNumericos,
        diferenciaUsd: difUsd,
        diferenciaBs: difBs,
        totalVentasUsd: arqueo.totalVentasUSD,
        totalAbonosCxcUsd: arqueo.totalAbonosCxCUSD,
        cantidadFacturas: arqueo.cantidadFacturas,
        observaciones,
      });

      toast.success('Turno cerrado y Reporte Z guardado');
      setDeclarados({});
      setObservaciones('');
      await cargarEstadoCaja();
    } catch (err) {
      toast.error(err.message || 'Error al cerrar turno');
    } finally {
      setProcesando(false);
    }
  }

  if (loading) {
    return (
      <div className="page-loading">
        <div className="loading-spinner" />
        <p>Calculando arqueo de caja...</p>
      </div>
    );
  }

  const { difUsd, difBs } = calcularDiferenciasGlobales();

  return (
    <div className="page">
      <div className="page__header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'rgba(22, 163, 74, 0.15)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.4rem',
            }}
          >
            <HiOutlineCalculator />
          </div>
          <div>
            <h1 className="page__title" style={{ margin: 0 }}>Cierre y Arqueo de Caja</h1>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {turnoAbierto
                ? `Turno abierto por ${turnoAbierto.cajero_nombre} el ${formatFecha(turnoAbierto.fecha_apertura, true)}`
                : 'Sin turno abierto — Vista previa de arqueo del día de hoy'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn--secondary" onClick={cargarEstadoCaja} style={{ minHeight: '44px' }}>
            <HiOutlineArrowPath /> Actualizar
          </button>
          {!turnoAbierto && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => setShowApertura(true)}
              style={{ minHeight: '44px' }}
            >
              <HiOutlineLockOpen /> Abrir Turno
            </button>
          )}
        </div>
      </div>

      {/* KPIs de Resumen */}
      {arqueo && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem' }}>
          <div className="card" style={{ padding: '1rem' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Ventas Facturadas ({arqueo.cantidadFacturas})</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)' }}>{formatUSD(arqueo.totalVentasUSD)}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{formatBs(arqueo.totalVentasBs)}</div>
          </div>

          <div className="card" style={{ padding: '1rem' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Efectivo Gaveta Esperado</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800 }}>{formatUSD(arqueo.efectivoEsperadoCajaUSD)}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{formatBs(arqueo.efectivoEsperadoCajaBs)}</div>
          </div>

          <div className="card" style={{ padding: '1rem' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Abonos CxC Cobrados</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#10B981' }}>{formatUSD(arqueo.totalAbonosCxCUSD)}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{formatBs(arqueo.totalAbonosCxCBs)}</div>
          </div>

          <div className="card" style={{ padding: '1rem' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Fiados / Créditos Otorgados</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#F59E0B' }}>{formatUSD(arqueo.totalCreditoOtorgadoUSD)}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Anuladas: {arqueo.facturasAnuladas}
            </div>
          </div>
        </div>
      )}

      {/* Barra de Acción Rápida para Conteo */}
      {turnoAbierto && (
        <div
          className="card"
          style={{
            padding: '0.85rem 1rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ fontSize: '0.88rem' }}>
            <strong>Diferencia Global:</strong>{' '}
            <span style={{ color: Math.abs(difUsd) < 0.01 ? '#10B981' : '#EF4444', fontWeight: 700 }}>
              {formatUSD(difUsd)}
            </span>{' '}
            /{' '}
            <span style={{ color: Math.abs(difBs) < 0.01 ? '#10B981' : '#EF4444', fontWeight: 700 }}>
              {formatBs(difBs)}
            </span>
          </div>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={igualarTodoAlSistema}
            style={{ minHeight: '44px' }}
          >
            <HiOutlineCheckBadge /> Igualar Todo al Sistema
          </button>
        </div>
      )}

      {/* Cuadrícula de Arqueo por Método */}
      <ArqueoMetodosGrid
        arqueo={arqueo}
        declarados={declarados}
        onChangeDeclarado={handleChangeDeclarado}
        onIgualarMetodo={handleIgualarMetodo}
        readOnly={!turnoAbierto}
      />

      {/* Observaciones y Botón de Cierre */}
      {turnoAbierto && (
        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label style={{ fontWeight: 600 }}>Observaciones / Novedades del Turno</label>
            <textarea
              rows={2}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Ej. Billete deteriorado, faltante justificado, entrega a administrador..."
              style={{ fontSize: '16px' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleCerrarTurno}
              disabled={procesando}
              style={{ minHeight: '48px', padding: '0 1.5rem', fontSize: '1rem', fontWeight: 700 }}
            >
              <HiOutlineLockClosed /> {procesando ? 'Cerrando Turno...' : 'Cerrar Caja y Guardar Reporte Z'}
            </button>
          </div>
        </div>
      )}

      {/* Historial de Cierres */}
      <HistorialCierresTable historial={historial} />

      <ModalAperturaCaja
        isOpen={showApertura}
        tasaActual={Number(tasaHoy?.tasa_usd_bs || 0)}
        onConfirm={handleAbrirTurno}
        onClose={() => setShowApertura(false)}
        loading={procesando}
      />
    </div>
  );
}
