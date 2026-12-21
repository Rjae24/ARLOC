import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import {
  getAsistenciaActiva,
  marcarEntrada,
  marcarSalida,
  formatDuracionMinutos,
  getMinutosTranscurridos,
} from '../../services/asistenciaService';
import { formatFecha } from '../../utils/formatters';
import { HiOutlineClock, HiOutlineArrowRightOnRectangle, HiOutlineArrowLeftOnRectangle } from 'react-icons/hi2';

export default function AsistenciaWidget() {
  const { profile, hasModule, isReadOnly, isAdmin, isSuperAdmin } = useAuth();
  const [activa, setActiva] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [minutosEnCurso, setMinutosEnCurso] = useState(0);

  const visible = !isSuperAdmin && !isAdmin && hasModule('asistencia') && Boolean(profile?.id);

  const cargar = useCallback(async () => {
    if (!visible) return;
    setLoading(true);
    try {
      const reg = await getAsistenciaActiva(profile.id);
      setActiva(reg);
      setMinutosEnCurso(reg ? getMinutosTranscurridos(reg.hora_entrada) : 0);
    } catch (err) {
      console.warn('Error cargando asistencia activa:', err.message);
    } finally {
      setLoading(false);
    }
  }, [profile?.id, visible]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    if (!activa) return undefined;
    const interval = setInterval(() => {
      setMinutosEnCurso(getMinutosTranscurridos(activa.hora_entrada));
    }, 30000);
    return () => clearInterval(interval);
  }, [activa]);

  if (!visible) return null;

  async function handleMarcar() {
    setBusy(true);
    try {
      if (activa) {
        const res = await marcarSalida();
        toast.success(`Salida registrada (${formatDuracionMinutos(res.minutos_trabajados)})`);
        setActiva(null);
        setMinutosEnCurso(0);
      } else {
        const res = await marcarEntrada();
        toast.success('Entrada registrada');
        setActiva(res);
        setMinutosEnCurso(0);
      }
    } catch (err) {
      toast.error(err.message || 'No se pudo registrar el movimiento');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        background: 'var(--bg-elevated)',
        border: activa ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid var(--border)',
        borderRadius: '12px',
        padding: '1rem 1.2rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.85rem',
        flexWrap: 'wrap',
        marginBottom: '1rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', minWidth: '220px' }}>
        <div
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '10px',
            background: activa ? 'rgba(16, 185, 129, 0.16)' : 'rgba(59, 130, 246, 0.14)',
            color: activa ? '#10B981' : '#60A5FA',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.35rem',
            flexShrink: 0,
          }}
        >
          <HiOutlineClock />
        </div>
        <div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
            Control de Asistencia
          </div>
          {loading ? (
            <div style={{ fontSize: '0.92rem', fontWeight: 600 }}>Verificando estado...</div>
          ) : activa ? (
            <>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: '#10B981' }}>
                En turno · {formatDuracionMinutos(minutosEnCurso)}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Entrada: {formatFecha(activa.hora_entrada, true)}
              </div>
            </>
          ) : (
            <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>
              Sin entrada marcada hoy
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        className={`btn ${activa ? 'btn--danger' : 'btn--primary'}`}
        style={{
          minHeight: '44px',
          minWidth: '170px',
          justifyContent: 'center',
          ...(activa ? { background: '#EF4444', borderColor: '#EF4444', color: '#fff' } : {}),
        }}
        disabled={loading || busy || isReadOnly}
        onClick={handleMarcar}
      >
        {busy ? (
          'Registrando...'
        ) : activa ? (
          <><HiOutlineArrowRightOnRectangle /> Marcar Salida</>
        ) : (
          <><HiOutlineArrowLeftOnRectangle /> Marcar Entrada</>
        )}
      </button>
    </div>
  );
}
