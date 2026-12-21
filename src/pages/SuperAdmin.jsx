import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { buildPaymentReminderUrl, buildTelUrl } from '../utils/phoneUtils';
import ModalNuevaEmpresa from '../components/superadmin/ModalNuevaEmpresa';
import ModalDetalleEmpresa from '../components/superadmin/ModalDetalleEmpresa';
import {
  HiOutlinePlus,
  HiOutlineArrowPath,
  HiOutlineShieldCheck,
  HiOutlineCalendarDays,
  HiOutlineLockClosed,
  HiOutlineLockOpen,
  HiOutlinePencilSquare,
  HiOutlineMagnifyingGlass,
  HiOutlinePhone,
  HiOutlineChatBubbleLeftRight,
  HiOutlineBuildingStorefront,
  HiOutlineCheckCircle,
  HiOutlineExclamationTriangle,
} from 'react-icons/hi2';

function getDaysDiff(dateStr) {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const vence = new Date(`${dateStr}T00:00:00`);
  return Math.floor((vence.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
}

function getEstadoKey(emp) {
  if (emp.estado === 'suspendido') return 'suspendido';
  const d = getDaysDiff(emp.fecha_vencimiento);
  if (d < -3) return 'solo_lectura';
  if (d < 0) return 'gracia';
  if (d <= 5) return 'por_vencer';
  return 'activo';
}

const KPI_STYLE = {
  background: 'var(--bg-elevated)',
  border: '1px solid var(--border)',
  borderRadius: '12px',
  padding: '1rem 1.15rem',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '0.75rem',
};

const ICON_BOX = (bg, color) => ({
  width: '44px',
  height: '44px',
  borderRadius: '10px',
  background: bg,
  color,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '1.35rem',
  flexShrink: 0,
});

export default function SuperAdmin() {
  const [empresas, setEmpresas] = useState([]);
  const [planes, setPlanes] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [userCounts, setUserCounts] = useState({});
  const [productCounts, setProductCounts] = useState({});
  const [ownerByEmpresa, setOwnerByEmpresa] = useState({});
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [empresaDetalle, setEmpresaDetalle] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const [search, setSearch] = useState('');
  const [filtroPlan, setFiltroPlan] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, planRes, usrRes, prodRes] = await Promise.all([
        supabase
          .from('empresas')
          .select('*, planes(id, nombre, max_usuarios, max_productos)')
          .order('created_at', { ascending: true }),
        supabase.from('planes').select('*').order('max_usuarios', { ascending: true }),
        supabase.from('usuarios').select('id, nombre_completo, email, rol, activo, empresa_id, es_superadmin, created_at'),
        supabase.from('productos').select('empresa_id'),
      ]);
      const allEmpresas = (empRes.data || []).filter((e) => !e.es_beta_publica);
      setEmpresas(allEmpresas);
      setPlanes(planRes.data || []);
      const allUsers = usrRes.data || [];
      setUsuarios(allUsers);

      const uCounts = {};
      const owners = {};
      allUsers.forEach((u) => {
        if (u.es_superadmin) return;
        if (u.activo) uCounts[u.empresa_id] = (uCounts[u.empresa_id] || 0) + 1;
        if (u.rol === 'admin' && !owners[u.empresa_id]) owners[u.empresa_id] = u;
      });
      setUserCounts(uCounts);
      setOwnerByEmpresa(owners);

      const pCounts = {};
      (prodRes.data || []).forEach((p) => {
        pCounts[p.empresa_id] = (pCounts[p.empresa_id] || 0) + 1;
      });
      setProductCounts(pCounts);
    } catch (err) {
      toast.error(err.message || 'Error cargando empresas');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function updateCompany(empresaId, payload, okMsg) {
    setBusyId(empresaId);
    try {
      const { data, error } = await supabase.functions.invoke('manage-tenant', {
        body: { action: 'update_company', empresa_id: empresaId, ...payload },
      });
      if (error) throw new Error(error.message || 'Error actualizando empresa');
      if (data?.error) throw new Error(data.error);
      toast.success(okMsg);
      await loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function renovar30Dias(emp) {
    const base = new Date(`${emp.fecha_vencimiento}T00:00:00`);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const start = base > hoy ? base : hoy;
    start.setDate(start.getDate() + 30);
    const nextDate = start.toISOString().slice(0, 10);
    updateCompany(emp.id, { fecha_vencimiento: nextDate, estado: 'activo' }, `Renovado hasta ${nextDate}`);
  }

  const totalActivas = empresas.filter((e) => getEstadoKey(e) === 'activo').length;
  const totalPorVencer = empresas.filter((e) => ['por_vencer', 'gracia'].includes(getEstadoKey(e))).length;
  const totalSoloLectura = empresas.filter((e) => ['solo_lectura', 'suspendido'].includes(getEstadoKey(e))).length;

  const empresasFiltradas = empresas.filter((emp) => {
    const q = search.trim().toLowerCase();
    const owner = ownerByEmpresa[emp.id];
    const matchSearch =
      !q ||
      emp.nombre.toLowerCase().includes(q) ||
      (emp.rif || '').toLowerCase().includes(q) ||
      (emp.telefono || '').toLowerCase().includes(q) ||
      (owner?.email || '').toLowerCase().includes(q);
    const matchPlan = !filtroPlan || emp.plan_id === filtroPlan;
    const key = getEstadoKey(emp);
    const matchEstado =
      !filtroEstado ||
      (filtroEstado === 'por_vencer' ? ['por_vencer', 'gracia'].includes(key) : key === filtroEstado) ||
      (filtroEstado === 'bloqueado' ? ['solo_lectura', 'suspendido'].includes(key) : false);
    return matchSearch && matchPlan && matchEstado;
  });

  const empresaSeleccionada = empresaDetalle
    ? empresas.find((e) => e.id === empresaDetalle.id) || empresaDetalle
    : null;

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <HiOutlineShieldCheck style={{ color: 'var(--primary)' }} /> Mis Clientes SaaS
          </h1>
          <p className="page__subtitle">
            Control de empresas, planes, fechas de pago y recordatorios por WhatsApp
          </p>
        </div>
        <div className="page__actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={loadData}
            disabled={loading}
            style={{ minHeight: '44px' }}
          >
            <HiOutlineArrowPath /> Actualizar
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setShowModal(true)}
            style={{ minHeight: '44px' }}
          >
            <HiOutlinePlus /> Nueva Empresa
          </button>
        </div>
      </div>

      {/* Tarjetas KPI Horizontales */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '0.9rem',
          marginBottom: '1rem',
        }}
      >
        <div style={KPI_STYLE}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total Clientes</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, lineHeight: 1.2, marginTop: '0.2rem' }}>{empresas.length}</div>
          </div>
          <div style={ICON_BOX('rgba(59, 130, 246, 0.14)', '#60A5FA')}>
            <HiOutlineBuildingStorefront />
          </div>
        </div>

        <div style={KPI_STYLE}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Al Día / Activos</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, lineHeight: 1.2, marginTop: '0.2rem', color: '#10B981' }}>{totalActivas}</div>
          </div>
          <div style={ICON_BOX('rgba(16, 185, 129, 0.14)', '#10B981')}>
            <HiOutlineCheckCircle />
          </div>
        </div>

        <div style={KPI_STYLE}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Por Vencer / Gracia</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, lineHeight: 1.2, marginTop: '0.2rem', color: '#F59E0B' }}>{totalPorVencer}</div>
          </div>
          <div style={ICON_BOX('rgba(245, 158, 11, 0.14)', '#F59E0B')}>
            <HiOutlineExclamationTriangle />
          </div>
        </div>

        <div style={KPI_STYLE}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Solo Lectura / Suspendidos</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, lineHeight: 1.2, marginTop: '0.2rem', color: '#EF4444' }}>{totalSoloLectura}</div>
          </div>
          <div style={ICON_BOX('rgba(239, 68, 68, 0.14)', '#EF4444')}>
            <HiOutlineLockClosed />
          </div>
        </div>
      </div>

      {/* Buscador y Filtros */}
      <div className="filters-bar" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <div className="search-box" style={{ flex: '1 1 260px' }}>
          <HiOutlineMagnifyingGlass className="search-box__icon" />
          <input
            type="text"
            placeholder="Buscar por empresa, RIF, correo o teléfono..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minHeight: '44px', fontSize: '16px' }}
          />
        </div>
        <select
          value={filtroPlan}
          onChange={(e) => setFiltroPlan(e.target.value)}
          style={{ minHeight: '44px', minWidth: '160px', fontSize: '15px' }}
        >
          <option value="">Todos los planes</option>
          {planes.map((p) => (
            <option key={p.id} value={p.id}>{p.nombre}</option>
          ))}
        </select>
        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          style={{ minHeight: '44px', minWidth: '180px', fontSize: '15px' }}
        >
          <option value="">Todos los estados</option>
          <option value="activo">Al día / Activos</option>
          <option value="por_vencer">Por vencer / Gracia</option>
          <option value="bloqueado">Solo Lectura / Suspendidos</option>
        </select>
      </div>

      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Empresa y Contacto</th>
                <th>Plan</th>
                <th>Uso</th>
                <th>Vencimiento</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {empresasFiltradas.map((emp) => {
                const dias = getDaysDiff(emp.fecha_vencimiento);
                const owner = ownerByEmpresa[emp.id];
                const isBusy = busyId === emp.id;
                const waUrl = buildPaymentReminderUrl(emp, dias);
                const telUrl = buildTelUrl(emp.telefono);

                let estadoBadge;
                if (emp.estado === 'suspendido') {
                  estadoBadge = <span className="badge badge--danger">Suspendido</span>;
                } else if (dias < -3) {
                  estadoBadge = <span className="badge badge--danger">Solo Lectura ({dias}d)</span>;
                } else if (dias < 0) {
                  estadoBadge = <span className="badge badge--warning">Gracia ({3 + dias}d)</span>;
                } else if (dias <= 5) {
                  estadoBadge = <span className="badge badge--warning">Por vencer ({dias}d)</span>;
                } else {
                  estadoBadge = <span className="badge badge--success">Activo ({dias}d)</span>;
                }

                return (
                  <tr key={emp.id}>
                    <td>
                      <strong style={{ fontSize: '0.95rem' }}>{emp.nombre}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                        {emp.rif || 'Sin RIF'} {owner?.email ? `· ${owner.email}` : ''}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: emp.telefono ? '#34D399' : 'var(--text-muted)', marginTop: '0.15rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <HiOutlinePhone style={{ fontSize: '0.85rem' }} />
                        {emp.telefono || 'Sin teléfono (edítalo en Ver / Editar)'}
                      </div>
                    </td>
                    <td>
                      <select
                        value={emp.plan_id}
                        disabled={isBusy}
                        onChange={(e) =>
                          updateCompany(emp.id, { plan_id: e.target.value }, `Plan actualizado a ${e.target.value}`)
                        }
                        style={{ minHeight: '40px' }}
                      >
                        {planes.map((p) => (
                          <option key={p.id} value={p.id}>{p.nombre}</option>
                        ))}
                      </select>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.85rem' }}>
                      <div><strong>{userCounts[emp.id] || 0}</strong> / {emp.planes?.max_usuarios ?? '—'} usuarios</div>
                      <div style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                        {productCounts[emp.id] || 0}{emp.planes?.max_productos ? ` / ${emp.planes.max_productos}` : ''} prods
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <input
                        type="date"
                        value={emp.fecha_vencimiento}
                        disabled={isBusy}
                        onChange={(e) =>
                          updateCompany(
                            emp.id,
                            { fecha_vencimiento: e.target.value },
                            `Fecha actualizada a ${e.target.value}`,
                          )
                        }
                        style={{ minHeight: '40px', colorScheme: 'dark' }}
                      />
                    </td>
                    <td>{estadoBadge}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn--secondary btn--xs"
                            title="Enviar recordatorio de pago por WhatsApp"
                            style={{ minHeight: '40px', color: '#22C55E', borderColor: 'rgba(34,197,94,0.4)', textDecoration: 'none' }}
                          >
                            <HiOutlineChatBubbleLeftRight /> WhatsApp
                          </a>
                        )}
                        {telUrl && (
                          <a
                            href={telUrl}
                            className="btn btn--secondary btn--xs"
                            title={`Llamar a ${emp.telefono}`}
                            style={{ minHeight: '40px', textDecoration: 'none' }}
                          >
                            <HiOutlinePhone /> Llamar
                          </a>
                        )}
                        <button
                          type="button"
                          className="btn btn--secondary btn--xs"
                          onClick={() => setEmpresaDetalle(emp)}
                          style={{ minHeight: '40px' }}
                        >
                          <HiOutlinePencilSquare /> Ver / Editar
                        </button>
                        <button
                          type="button"
                          className="btn btn--secondary btn--xs"
                          disabled={isBusy}
                          onClick={() => renovar30Dias(emp)}
                          style={{ minHeight: '40px' }}
                        >
                          <HiOutlineCalendarDays /> +30 días
                        </button>
                        <button
                          type="button"
                          className="btn btn--secondary btn--xs"
                          disabled={isBusy}
                          onClick={() =>
                            updateCompany(
                              emp.id,
                              { estado: emp.estado === 'activo' ? 'suspendido' : 'activo' },
                              emp.estado === 'activo' ? 'Empresa suspendida' : 'Empresa reactivada',
                            )
                          }
                          style={{
                            minHeight: '40px',
                            color: emp.estado === 'activo' ? '#EF4444' : '#10B981',
                            borderColor: emp.estado === 'activo' ? 'rgba(239,68,68,0.35)' : 'rgba(16,185,129,0.35)',
                          }}
                        >
                          {emp.estado === 'activo' ? <><HiOutlineLockClosed /> Suspender</> : <><HiOutlineLockOpen /> Activar</>}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {empresasFiltradas.length === 0 && (
                <tr>
                  <td colSpan="6" className="table__empty">
                    {loading ? 'Cargando clientes...' : 'No se encontraron clientes con esos filtros'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ModalNuevaEmpresa
        show={showModal}
        planes={planes}
        onClose={() => setShowModal(false)}
        onCreated={loadData}
      />

      <ModalDetalleEmpresa
        empresa={empresaSeleccionada}
        usuarios={usuarios}
        productCount={empresaSeleccionada ? productCounts[empresaSeleccionada.id] || 0 : 0}
        diasParaVencer={empresaSeleccionada ? getDaysDiff(empresaSeleccionada.fecha_vencimiento) : null}
        onUpdated={loadData}
        onClose={() => setEmpresaDetalle(null)}
      />
    </div>
  );
}
