import { useNavigate } from 'react-router-dom';
import { formatUSD, formatBs, formatTasa, formatFecha } from '../../utils/formatters';
import {
  HiOutlineBanknotes,
  HiOutlineDocumentText,
  HiOutlineArrowTrendingUp,
  HiOutlineCalendarDays,
  HiOutlineShoppingCart,
  HiOutlineCalculator,
  HiOutlineCreditCard,
  HiOutlineCube,
  HiOutlineTruck,
  HiOutlineChartBar,
  HiOutlineArrowPath,
  HiOutlineArrowRight,
} from 'react-icons/hi2';

export default function ResumenKPIs({
  stats,
  isAdmin,
  tasaValor,
  syncingBCV,
  onSincronizarBCV,
}) {
  const navigate = useNavigate();

  const accesosRapidos = [
    { label: 'Caja (POS)', to: '/pos', icon: HiOutlineShoppingCart, primary: true },
    { label: 'Cierre / Arqueo', to: '/cierre-caja', icon: HiOutlineCalculator },
    { label: 'Fiados (CxC)', to: '/cuentas-por-cobrar', icon: HiOutlineCreditCard },
    ...(isAdmin
      ? [
          { label: 'Inventario', to: '/inventario', icon: HiOutlineCube },
          { label: 'Compras', to: '/ordenes-compra', icon: HiOutlineTruck },
          { label: 'Historial Ventas', to: '/historial', icon: HiOutlineDocumentText },
          { label: 'Reportes', to: '/reportes', icon: HiOutlineChartBar },
        ]
      : []),
  ];

  return (
    <>
      {/* Barra de Accesos Directos Operativos */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
        {accesosRapidos.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.to}
              type="button"
              className={`btn ${item.primary ? 'btn--primary' : 'btn--secondary'}`}
              onClick={() => navigate(item.to)}
              style={{ minHeight: '44px', fontSize: '0.85rem', fontWeight: 600 }}
            >
              <Icon style={{ fontSize: '1.1rem' }} /> {item.label}
            </button>
          );
        })}
      </div>

      {/* Tarjetas KPI Interactivas con Accesos Directos */}
      <div className="stats-grid">
        <div
          className="stat-card"
          onClick={() => navigate('/pos')}
          style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'stretch', gap: '0.65rem' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div className="stat-card__icon stat-card__icon--primary">
              <HiOutlineBanknotes />
            </div>
            <div className="stat-card__content">
              <span className="stat-card__label">Ventas Hoy</span>
              <span className="stat-card__value">{formatUSD(stats.ventasHoy)}</span>
              <span className="stat-card__sub">
                {stats.facturasHoy} factura(s){tasaValor > 0 ? ` · ${formatBs(stats.ventasHoy * tasaValor)}` : ''}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)', paddingTop: '0.45rem', fontSize: '0.78rem' }}>
            <span style={{ color: 'var(--primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              Ir a Caja <HiOutlineArrowRight />
            </span>
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={(e) => {
                e.stopPropagation();
                navigate('/cierre-caja');
              }}
              style={{ minHeight: '34px', fontSize: '0.75rem' }}
            >
              Arqueo
            </button>
          </div>
        </div>

        <div
          className="stat-card"
          onClick={() => navigate(isAdmin ? '/historial' : '/pos')}
          style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'stretch', gap: '0.65rem' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div className="stat-card__icon stat-card__icon--success">
              <HiOutlineCalendarDays />
            </div>
            <div className="stat-card__content">
              <span className="stat-card__label">Ventas Semana</span>
              <span className="stat-card__value">{formatUSD(stats.ventasSemana)}</span>
              <span className="stat-card__sub">
                {stats.facturasSemana} factura(s){tasaValor > 0 ? ` · ${formatBs(stats.ventasSemana * tasaValor)}` : ''}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)', paddingTop: '0.45rem', fontSize: '0.78rem' }}>
            <span style={{ color: '#10B981', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              {isAdmin ? 'Ver Historial' : 'Facturar en Caja'} <HiOutlineArrowRight />
            </span>
          </div>
        </div>

        <div
          className="stat-card"
          onClick={() => navigate(isAdmin ? '/reportes' : '/cuentas-por-cobrar')}
          style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'stretch', gap: '0.65rem' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div className="stat-card__icon stat-card__icon--warning">
              <HiOutlineArrowTrendingUp />
            </div>
            <div className="stat-card__content">
              <span className="stat-card__label">Ventas del Mes</span>
              <span className="stat-card__value">{formatUSD(stats.ventasMes)}</span>
              <span className="stat-card__sub">
                {stats.facturasMes} factura(s){tasaValor > 0 ? ` · ${formatBs(stats.ventasMes * tasaValor)}` : ''}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)', paddingTop: '0.45rem', fontSize: '0.78rem' }}>
            <span style={{ color: '#F59E0B', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              {isAdmin ? 'Ver Reportes' : 'Ver Fiados (CxC)'} <HiOutlineArrowRight />
            </span>
          </div>
        </div>

        <div
          className="stat-card"
          onClick={() => navigate(isAdmin ? '/tasa-cambio' : '/pos')}
          style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'stretch', gap: '0.65rem' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div className="stat-card__icon stat-card__icon--info">
              <HiOutlineDocumentText />
            </div>
            <div className="stat-card__content">
              <span className="stat-card__label">Tasa del Día (BCV)</span>
              <span className="stat-card__value">
                {stats.tasaActual ? `Bs ${formatTasa(stats.tasaActual.tasa_usd_bs)}` : 'Sin registrar'}
              </span>
              <span className="stat-card__sub">
                {stats.tasaActual ? formatFecha(stats.tasaActual.fecha_registro) : 'Requiere registro'}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)', paddingTop: '0.45rem', fontSize: '0.78rem' }}>
            <span style={{ color: '#3B82F6', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              {isAdmin ? 'Gestionar Tasa' : 'Ir a Caja'} <HiOutlineArrowRight />
            </span>
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={onSincronizarBCV}
              disabled={syncingBCV}
              style={{ minHeight: '34px', fontSize: '0.75rem' }}
              title="Sincronizar tasa BCV ahora"
            >
              <HiOutlineArrowPath /> {syncingBCV ? 'Cargando...' : 'Sync BCV'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
