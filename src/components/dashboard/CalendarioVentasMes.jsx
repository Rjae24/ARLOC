import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { formatUSD, formatBs } from '../../utils/formatters';
import {
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineCalendarDays,
  HiOutlineArrowTopRightOnSquare,
} from 'react-icons/hi2';

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MESES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

function toLocalDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function CalendarioVentasMes({
  facturasMesActual = [],
  isAdmin = false,
  vendedorId = null,
  tasaValor = 0,
}) {
  const navigate = useNavigate();
  const hoy = useMemo(() => new Date(), []);
  const hoyKey = toLocalDateKey(hoy);

  const [mesCursor, setMesCursor] = useState(() => new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const [selectedKey, setSelectedKey] = useState(hoyKey);
  const [facturasOtroMes, setFacturasOtroMes] = useState([]);
  const [loadingMes, setLoadingMes] = useState(false);

  const esMesActual =
    mesCursor.getFullYear() === hoy.getFullYear() && mesCursor.getMonth() === hoy.getMonth();

  useEffect(() => {
    if (esMesActual) return;

    let cancelado = false;
    async function cargarMes() {
      setLoadingMes(true);
      try {
        const y = mesCursor.getFullYear();
        const m = mesCursor.getMonth();
        const inicio = new Date(y, m, 1, 0, 0, 0, 0).toISOString();
        const fin = new Date(y, m + 1, 0, 23, 59, 59, 999).toISOString();

        let q = supabase
          .from('facturas')
          .select('id, numero_factura, total_usd, total_bs, fecha_emision, estado')
          .eq('estado', 'emitida')
          .gte('fecha_emision', inicio)
          .lte('fecha_emision', fin);

        if (!isAdmin && vendedorId) {
          q = q.eq('vendedor_id', vendedorId);
        }

        const { data, error } = await q;
        if (!cancelado && !error) {
          setFacturasOtroMes(data || []);
        }
      } catch (err) {
        console.error('Error cargando ventas del mes en calendario:', err);
      } finally {
        if (!cancelado) setLoadingMes(false);
      }
    }

    cargarMes();
    return () => {
      cancelado = true;
    };
  }, [esMesActual, mesCursor, isAdmin, vendedorId]);

  const facturasActivas = esMesActual ? facturasMesActual : facturasOtroMes;

  const ventasPorDia = useMemo(() => {
    const map = {};
    for (const f of facturasActivas) {
      if (!f?.fecha_emision) continue;
      const key = toLocalDateKey(new Date(f.fecha_emision));
      if (!map[key]) {
        map[key] = { count: 0, totalUsd: 0, totalBs: 0 };
      }
      map[key].count += 1;
      map[key].totalUsd += parseFloat(f.total_usd || 0);
      map[key].totalBs += parseFloat(f.total_bs || 0);
    }
    return map;
  }, [facturasActivas]);

  const celdasCalendario = useMemo(() => {
    const year = mesCursor.getFullYear();
    const month = mesCursor.getMonth();
    const primerDia = new Date(year, month, 1);
    const ultimoDia = new Date(year, month + 1, 0);
    const totalDias = ultimoDia.getDate();

    // Lunes = 0 ... Domingo = 6
    const offsetLunes = (primerDia.getDay() + 6) % 7;
    const cells = [];

    for (let i = 0; i < offsetLunes; i++) {
      cells.push({ empty: true, key: `empty-${i}` });
    }

    for (let day = 1; day <= totalDias; day++) {
      const dateObj = new Date(year, month, day);
      const key = toLocalDateKey(dateObj);
      cells.push({
        empty: false,
        day,
        key,
        info: ventasPorDia[key] || { count: 0, totalUsd: 0, totalBs: 0 },
      });
    }
    return cells;
  }, [mesCursor, ventasPorDia]);

  const detalleDia = ventasPorDia[selectedKey] || { count: 0, totalUsd: 0, totalBs: 0 };
  const totalBsDia =
    detalleDia.totalBs > 0
      ? detalleDia.totalBs
      : tasaValor > 0
      ? detalleDia.totalUsd * tasaValor
      : 0;
  const ticketProm = detalleDia.count > 0 ? detalleDia.totalUsd / detalleDia.count : 0;

  function cambiarMes(delta) {
    const next = new Date(mesCursor.getFullYear(), mesCursor.getMonth() + delta, 1);
    setMesCursor(next);
    const isNextHoy = next.getFullYear() === hoy.getFullYear() && next.getMonth() === hoy.getMonth();
    setSelectedKey(isNextHoy ? hoyKey : toLocalDateKey(next));
  }

  function irAHoy() {
    setMesCursor(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
    setSelectedKey(hoyKey);
  }

  return (
    <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {/* Header del calendario */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <HiOutlineCalendarDays style={{ color: 'var(--primary)', fontSize: '1.2rem' }} />
          <h3 className="card__title" style={{ margin: 0 }}>
            Calendario de Ventas — {MESES_ES[mesCursor.getMonth()]} {mesCursor.getFullYear()}
          </h3>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <button
            type="button"
            className="btn btn--secondary btn--xs"
            onClick={() => cambiarMes(-1)}
            style={{ minWidth: '40px', minHeight: '40px', justifyContent: 'center' }}
            aria-label="Mes anterior"
          >
            <HiOutlineChevronLeft />
          </button>
          {!esMesActual && (
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={irAHoy}
              style={{ minHeight: '40px', padding: '0 0.65rem' }}
            >
              Hoy
            </button>
          )}
          <button
            type="button"
            className="btn btn--secondary btn--xs"
            onClick={() => cambiarMes(1)}
            style={{ minWidth: '40px', minHeight: '40px', justifyContent: 'center' }}
            aria-label="Mes siguiente"
          >
            <HiOutlineChevronRight />
          </button>
        </div>
      </div>

      {/* Cabecera días */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: '4px',
          textAlign: 'center',
          fontSize: '0.72rem',
          fontWeight: 700,
          color: 'var(--text-secondary)',
          textTransform: 'uppercase',
        }}
      >
        {DIAS_SEMANA.map((d) => (
          <div key={d} style={{ padding: '0.2rem 0' }}>{d}</div>
        ))}
      </div>

      {/* Grilla de días */}
      {loadingMes ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          Cargando ventas del mes...
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: '4px',
          }}
        >
          {celdasCalendario.map((cell) => {
            if (cell.empty) {
              return <div key={cell.key} style={{ minHeight: '56px' }} />;
            }

            const isToday = cell.key === hoyKey;
            const isSelected = cell.key === selectedKey;
            const tieneVentas = cell.info.count > 0;

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedKey(cell.key)}
                style={{
                  minHeight: '60px',
                  padding: '0.3rem 0.2rem',
                  borderRadius: '8px',
                  border: isSelected
                    ? '2px solid var(--primary)'
                    : isToday
                    ? '1px solid rgba(34, 197, 94, 0.55)'
                    : '1px solid var(--border)',
                  background: isSelected
                    ? 'rgba(22, 163, 74, 0.14)'
                    : tieneVentas
                    ? 'rgba(34, 197, 94, 0.06)'
                    : 'var(--bg-elevated)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '2px',
                  transition: 'all 0.15s ease',
                  overflow: 'hidden',
                }}
                title={`${cell.key}: ${cell.info.count} venta(s) — ${formatUSD(cell.info.totalUsd)}`}
              >
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: isToday || isSelected ? 800 : 600,
                    color: isToday ? 'var(--primary)' : 'var(--text-secondary)',
                    lineHeight: 1.1,
                  }}
                >
                  {cell.day}
                </span>

                {tieneVentas ? (
                  <>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '1px 5px',
                        borderRadius: '999px',
                        background: 'var(--primary)',
                        color: '#fff',
                        lineHeight: 1.25,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {cell.info.count} {cell.info.count === 1 ? 'vta' : 'vtas'}
                    </span>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '100%',
                      }}
                    >
                      ${cell.info.totalUsd.toFixed(0)}
                    </span>
                  </>
                ) : (
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted, #64748b)' }}>—</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Detalle del día seleccionado */}
      <div
        style={{
          padding: '0.75rem 0.9rem',
          borderRadius: '8px',
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.65rem',
        }}
      >
        <div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            Detalle del <strong>{selectedKey}</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem', flexWrap: 'wrap', marginTop: '2px' }}>
            <span style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--primary)' }}>
              {detalleDia.count} {detalleDia.count === 1 ? 'venta' : 'ventas'}
            </span>
            <span style={{ fontWeight: 700 }}>{formatUSD(detalleDia.totalUsd)}</span>
            {totalBsDia > 0 && (
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                ({formatBs(totalBsDia)})
              </span>
            )}
            {detalleDia.count > 0 && (
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                · Promedio: {formatUSD(ticketProm)}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          className="btn btn--secondary btn--xs"
          onClick={() => navigate(isAdmin ? '/historial' : '/pos')}
          style={{ minHeight: '40px' }}
        >
          {isAdmin ? 'Ver Historial' : 'Ir a Caja'} <HiOutlineArrowTopRightOnSquare />
        </button>
      </div>
    </div>
  );
}
