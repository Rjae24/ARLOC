import { useAuth } from '../../contexts/AuthContext';
import { HiOutlineExclamationTriangle, HiOutlineLockClosed, HiOutlineSparkles } from 'react-icons/hi2';

export default function SubscriptionBanner() {
  const { empresa, plan, isAdmin, isSuperAdmin, subscriptionStatus, diasParaVencer, isReadOnly } = useAuth();

  if (!empresa || isSuperAdmin) return null;

  const banners = [];

  if (empresa.es_beta_publica) {
    banners.push(
      <div
        key="beta"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.55rem 1rem',
          fontSize: '0.85rem',
          background: 'rgba(59, 130, 246, 0.12)',
          color: '#2563EB',
          borderBottom: '1px solid rgba(59, 130, 246, 0.25)',
          flexWrap: 'wrap',
        }}
      >
        <HiOutlineSparkles style={{ flexShrink: 0 }} />
        <span>
          <strong>Modo Beta Demo:</strong> entorno de prueba público limitado a {plan?.max_productos ?? 50} productos.
        </span>
      </div>,
    );
  }

  if (isReadOnly) {
    banners.push(
      <div
        key="readonly"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.65rem 1rem',
          fontSize: '0.875rem',
          background: 'rgba(239, 68, 68, 0.14)',
          color: '#DC2626',
          borderBottom: '1px solid rgba(239, 68, 68, 0.35)',
          fontWeight: 500,
          flexWrap: 'wrap',
        }}
      >
        <HiOutlineLockClosed style={{ flexShrink: 0 }} />
        <span>
          <strong>Modo Solo Lectura:</strong>{' '}
          {subscriptionStatus === 'suspendido'
            ? 'La cuenta se encuentra suspendida. Solo consulta disponible.'
            : 'La suscripción ha vencido tras los 3 días de gracia. Puede consultar sus datos, pero no registrar nuevas operaciones.'}
        </span>
      </div>,
    );
  } else if (isAdmin && subscriptionStatus === 'gracia') {
    const diasGraciaRestantes = Math.max(0, 3 + diasParaVencer);
    banners.push(
      <div
        key="gracia"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.65rem 1rem',
          fontSize: '0.875rem',
          background: 'rgba(249, 115, 22, 0.16)',
          color: '#C2410C',
          borderBottom: '1px solid rgba(249, 115, 22, 0.35)',
          fontWeight: 600,
          flexWrap: 'wrap',
        }}
      >
        <HiOutlineExclamationTriangle style={{ flexShrink: 0 }} />
        <span>
          Aviso urgente de pago (solo visible para el dueño): su suscripción venció el{' '}
          {empresa.fecha_vencimiento}. Quedan {diasGraciaRestantes}{' '}
          {diasGraciaRestantes === 1 ? 'día' : 'días'} de gracia antes de pasar a Solo Lectura.
        </span>
      </div>,
    );
  } else if (isAdmin && subscriptionStatus === 'aviso_5_dias') {
    banners.push(
      <div
        key="aviso5"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.6rem 1rem',
          fontSize: '0.85rem',
          background: 'rgba(234, 179, 8, 0.16)',
          color: '#A16207',
          borderBottom: '1px solid rgba(234, 179, 8, 0.35)',
          flexWrap: 'wrap',
        }}
      >
        <HiOutlineExclamationTriangle style={{ flexShrink: 0 }} />
        <span>
          Recordatorio de pago (solo visible para el dueño): su plan <strong>{plan?.nombre}</strong>{' '}
          {diasParaVencer === 0
            ? 'vence hoy.'
            : `vence en ${diasParaVencer} ${diasParaVencer === 1 ? 'día' : 'días'} (${empresa.fecha_vencimiento}).`}
        </span>
      </div>,
    );
  }

  if (banners.length === 0) return null;

  return <div className="subscription-banners">{banners}</div>;
}
