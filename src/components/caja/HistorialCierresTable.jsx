import { useState } from 'react';
import { formatUSD, formatBs, formatFecha } from '../../utils/formatters';
import { METODOS_ARQUEO } from '../../services/cierreCajaService';
import { HiOutlinePrinter, HiOutlineEye, HiOutlineXMark } from 'react-icons/hi2';

export default function HistorialCierresTable({ historial = [] }) {
  const [turnoDetalle, setTurnoDetalle] = useState(null);

  if (historial.length === 0) {
    return (
      <div className="card" style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
        No hay cierres de caja registrados todavía.
      </div>
    );
  }

  return (
    <>
      <div className="card" style={{ padding: '1rem' }}>
        <h3 className="card__title" style={{ marginBottom: '0.85rem' }}>
          Historial de Cierres de Caja (Reporte Z)
        </h3>

        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Cajero</th>
                <th>Apertura</th>
                <th>Cierre</th>
                <th>Facturas</th>
                <th>Ventas USD</th>
                <th>Abonos CxC</th>
                <th>Dif. USD / Bs</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {historial.map((t) => {
                const difU = Number(t.diferencia_usd || 0);
                const difB = Number(t.diferencia_bs || 0);
                const cuadre = Math.abs(difU) < 0.01 && Math.abs(difB) < 0.01;
                return (
                  <tr key={t.id}>
                    <td style={{ fontWeight: 600 }}>{t.cajero_nombre}</td>
                    <td>{formatFecha(t.fecha_apertura, true)}</td>
                    <td>{formatFecha(t.fecha_cierre, true)}</td>
                    <td>{t.cantidad_facturas}</td>
                    <td style={{ fontWeight: 700, color: 'var(--primary)' }}>
                      {formatUSD(t.total_ventas_usd)}
                    </td>
                    <td>{formatUSD(t.total_abonos_cxc_usd)}</td>
                    <td>
                      <span className={`badge badge--${cuadre ? 'success' : 'warning'}`}>
                        {cuadre ? 'Cuadre Exacto' : `${formatUSD(difU)} / ${formatBs(difB)}`}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn--ghost btn--xs"
                        onClick={() => setTurnoDetalle(t)}
                        style={{ minHeight: '38px' }}
                        title="Ver Reporte Z"
                      >
                        <HiOutlineEye /> Ver Z
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {turnoDetalle && (
        <div className="modal-overlay" onClick={() => setTurnoDetalle(null)} style={{ zIndex: 400 }}>
          <div className="modal modal--md" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '620px' }}>
            <div className="modal__header no-print">
              <div>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Reporte Z — Cierre de Turno</h2>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Cajero: {turnoDetalle.cajero_nombre}
                </p>
              </div>
              <button
                type="button"
                className="modal__close"
                onClick={() => setTurnoDetalle(null)}
                style={{ minWidth: '44px', minHeight: '44px' }}
              >
                <HiOutlineXMark />
              </button>
            </div>

            <div className="modal__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '0.5rem',
                  padding: '0.75rem',
                  borderRadius: '8px',
                  background: 'var(--bg-elevated)',
                  fontSize: '0.82rem',
                }}
              >
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Apertura: </span>
                  <strong>{formatFecha(turnoDetalle.fecha_apertura, true)}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Cierre: </span>
                  <strong>{formatFecha(turnoDetalle.fecha_cierre, true)}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Ventas Totales: </span>
                  <strong>{formatUSD(turnoDetalle.total_ventas_usd)}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Abonos CxC: </span>
                  <strong>{formatUSD(turnoDetalle.total_abonos_cxc_usd)}</strong>
                </div>
              </div>

              <div className="table-responsive">
                <table className="table" style={{ fontSize: '0.85rem' }}>
                  <thead>
                    <tr>
                      <th>Método</th>
                      <th>Sistema</th>
                      <th>Declarado</th>
                      <th>Diferencia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {METODOS_ARQUEO.map((m) => {
                      const esUSD = m.moneda === 'usd';
                      const fmt = esUSD ? formatUSD : formatBs;
                      const sis = turnoDetalle.totales_sistema || {};
                      let esperado = 0;
                      if (m.id === 'efectivo_usd') esperado = Number(sis.efectivoEsperadoCajaUSD || 0);
                      else if (m.id === 'efectivo_bs') esperado = Number(sis.efectivoEsperadoCajaBs || 0);
                      else esperado = Number(sis.porMetodo?.[m.id]?.[esUSD ? 'monto_usd' : 'monto_bs'] || 0);

                      const dec = Number(turnoDetalle.totales_declarados?.[m.id] || 0);
                      const diff = parseFloat((dec - esperado).toFixed(2));
                      return (
                        <tr key={m.id}>
                          <td>{m.label}</td>
                          <td>{fmt(esperado)}</td>
                          <td>{fmt(dec)}</td>
                          <td style={{ fontWeight: 700, color: Math.abs(diff) < 0.01 ? '#10B981' : '#EF4444' }}>
                            {diff > 0 ? '+' : ''}{fmt(diff)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {turnoDetalle.observaciones && (
                <div style={{ fontSize: '0.85rem', padding: '0.65rem', background: 'var(--bg-elevated)', borderRadius: '6px' }}>
                  <strong>Observaciones:</strong> {turnoDetalle.observaciones}
                </div>
              )}
            </div>

            <div className="modal__footer no-print" style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn--secondary" onClick={() => setTurnoDetalle(null)} style={{ minHeight: '44px' }}>
                Cerrar
              </button>
              <button type="button" className="btn btn--primary" onClick={() => window.print()} style={{ minHeight: '44px' }}>
                <HiOutlinePrinter /> Imprimir Reporte Z
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
