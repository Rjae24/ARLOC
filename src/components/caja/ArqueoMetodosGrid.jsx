import { METODOS_ARQUEO } from '../../services/cierreCajaService';
import { formatUSD, formatBs } from '../../utils/formatters';
import { HiOutlineCheckCircle, HiOutlineExclamationTriangle } from 'react-icons/hi2';

export default function ArqueoMetodosGrid({
  arqueo,
  declarados,
  onChangeDeclarado,
  onIgualarMetodo,
  readOnly = false,
}) {
  if (!arqueo) return null;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.85rem' }}>
      {METODOS_ARQUEO.map((m) => {
        const sistemaData = arqueo.porMetodo?.[m.id] || { monto_usd: 0, monto_bs: 0, operaciones: 0 };
        const esUSD = m.moneda === 'usd';

        const esperado =
          m.id === 'efectivo_usd'
            ? arqueo.efectivoEsperadoCajaUSD
            : m.id === 'efectivo_bs'
            ? arqueo.efectivoEsperadoCajaBs
            : esUSD
            ? sistemaData.monto_usd
            : sistemaData.monto_bs;

        const valorDeclaradoRaw = declarados[m.id] ?? '';
        const valorDeclarado = valorDeclaradoRaw === '' ? 0 : parseFloat(valorDeclaradoRaw) || 0;
        const diferencia = parseFloat((valorDeclarado - esperado).toFixed(2));
        const cuadreExacto = Math.abs(diferencia) < 0.01;

        const diffColor = cuadreExacto
          ? '#10B981'
          : diferencia > 0
          ? '#3B82F6'
          : '#EF4444';

        const formatFn = esUSD ? formatUSD : formatBs;

        return (
          <div
            key={m.id}
            className="card"
            style={{
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.7rem',
              borderColor: !readOnly && valorDeclaradoRaw !== '' ? (cuadreExacto ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.35)') : 'var(--border)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>{m.label}</h4>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  {sistemaData.operaciones} {sistemaData.operaciones === 1 ? 'operación' : 'operaciones'}
                  {m.esEfectivo && (
                    <> · Incluye fondo ({esUSD ? formatUSD(arqueo.fondoInicialUsd) : formatBs(arqueo.fondoInicialBs)})</>
                  )}
                </span>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  className="btn btn--ghost btn--xs"
                  onClick={() => onIgualarMetodo(m.id, esperado)}
                  style={{ minHeight: '36px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                  title="Copiar monto esperado del sistema"
                >
                  Igualar
                </button>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0.5rem 0.7rem',
                borderRadius: '8px',
                background: 'var(--bg-elevated)',
                fontSize: '0.85rem',
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>Esperado Sistema:</span>
              <strong style={{ fontSize: '0.95rem' }}>{formatFn(esperado)}</strong>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Conteo Físico / Declarado ({esUSD ? 'USD' : 'Bs'})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                disabled={readOnly}
                value={valorDeclaradoRaw}
                onChange={(e) => onChangeDeclarado(m.id, e.target.value)}
                placeholder={esperado.toFixed(2)}
                style={{ fontSize: '16px', minHeight: '44px', fontWeight: 600 }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '0.82rem',
                fontWeight: 600,
                color: diffColor,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                {cuadreExacto ? <HiOutlineCheckCircle /> : <HiOutlineExclamationTriangle />}
                {cuadreExacto ? 'Cuadre exacto' : diferencia > 0 ? 'Sobrante:' : 'Faltante:'}
              </span>
              <span>
                {cuadreExacto ? formatFn(0) : `${diferencia > 0 ? '+' : ''}${formatFn(diferencia)}`}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
