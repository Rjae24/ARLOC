import { useState } from 'react';
import { HiOutlineLockOpen, HiOutlineBanknotes } from 'react-icons/hi2';
import { formatTasa } from '../../utils/formatters';

export default function ModalAperturaCaja({ isOpen, tasaActual, onConfirm, onClose, loading }) {
  const [fondoUsd, setFondoUsd] = useState('0');
  const [fondoBs, setFondoBs] = useState('0');

  if (!isOpen) return null;

  function handleSubmit(e) {
    e.preventDefault();
    onConfirm({
      fondoInicialUsd: Math.max(0, parseFloat(fondoUsd) || 0),
      fondoInicialBs: Math.max(0, parseFloat(fondoBs) || 0),
    });
  }

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 350 }}>
      <div className="modal modal--sm" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '460px' }}>
        <div className="modal__header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'rgba(22, 163, 74, 0.15)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.25rem',
              }}
            >
              <HiOutlineBanknotes />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Abrir Turno de Caja</h2>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Registra el fondo inicial (sencillo / cambio) en gaveta
              </p>
            </div>
          </div>
          <button type="button" className="modal__close" onClick={onClose} style={{ minWidth: '44px', minHeight: '44px' }}>
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal__body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {tasaActual > 0 && (
              <div
                style={{
                  padding: '0.65rem 0.9rem',
                  borderRadius: '8px',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border)',
                  fontSize: '0.85rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ color: 'var(--text-secondary)' }}>Tasa BCV de Apertura:</span>
                <strong>Bs {formatTasa(tasaActual)}</strong>
              </div>
            )}

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ fontWeight: 600 }}>Fondo Inicial en Efectivo ($ USD)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={fondoUsd}
                onChange={(e) => setFondoUsd(e.target.value)}
                placeholder="0.00"
                style={{ fontSize: '16px', minHeight: '44px' }}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ fontWeight: 600 }}>Fondo Inicial en Efectivo (Bs)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={fondoBs}
                onChange={(e) => setFondoBs(e.target.value)}
                placeholder="0.00"
                style={{ fontSize: '16px', minHeight: '44px' }}
              />
            </div>
          </div>

          <div className="modal__footer" style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onClose}
              style={{ minHeight: '44px' }}
              disabled={loading}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={loading}
              style={{ minHeight: '44px', flex: 1, justifyContent: 'center' }}
            >
              <HiOutlineLockOpen /> {loading ? 'Abriendo...' : 'Abrir Turno de Caja'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
