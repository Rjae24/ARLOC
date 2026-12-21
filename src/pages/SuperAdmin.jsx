import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import ModalNuevaEmpresa from '../components/superadmin/ModalNuevaEmpresa';
import ModalDetalleEmpresa from '../components/superadmin/ModalDetalleEmpresa';
import {
  HiOutlinePlus,
  HiOutlineArrowPath,
  HiOutlineShieldCheck,
  HiOutlineCalendarDays,
  HiOutlineLockClosed,
  HiOutlineLockOpen,
  HiOutlineEye,
} from 'react-icons/hi2';

function getDaysDiff(dateStr) {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const vence = new Date(`${dateStr}T00:00:00`);
  return Math.floor((vence.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
}

export default function SuperAdmin() {
  const [empresas, setEmpresas] = useState([]);
  const [planes, setPlanes] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [userCounts, setUserCounts] = useState({});
  const [productCounts, setProductCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [empresaDetalle, setEmpresaDetalle] = useState(null);
  const [busyId, setBusyId] = useState(null);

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
      allUsers.forEach((u) => {
        if (u.activo && !u.es_superadmin) uCounts[u.empresa_id] = (uCounts[u.empresa_id] || 0) + 1;
      });
      setUserCounts(uCounts);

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

  const totalActivas = empresas.filter((e) => e.estado === 'activo' && getDaysDiff(e.fecha_vencimiento) >= -3).length;
  const totalPorVencer = empresas.filter((e) => {
    const d = getDaysDiff(e.fecha_vencimiento);
    return e.estado === 'activo' && d >= -3 && d <= 5;
  }).length;
  const totalSoloLectura = empresas.filter((e) => e.estado === 'suspendido' || getDaysDiff(e.fecha_vencimiento) < -3).length;

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <HiOutlineShieldCheck style={{ color: 'var(--primary)' }} /> Mis Clientes SaaS
          </h1>
          <p className="page__subtitle">
            Administración exclusiva de empresas, planes, fechas de pago y usuarios por cliente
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

      {/* KPIs exclusivos del SaaS */}
      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', marginBottom: '1rem' }}>
        <div className="kpi-card">
          <div className="kpi-card__info">
            <span className="kpi-card__label">Total Clientes</span>
            <span className="kpi-card__value">{empresas.length}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-card__info">
            <span className="kpi-card__label">Activos</span>
            <span className="kpi-card__value" style={{ color: '#10B981' }}>{totalActivas}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-card__info">
            <span className="kpi-card__label">Por Vencer / Gracia</span>
            <span className="kpi-card__value" style={{ color: '#F59E0B' }}>{totalPorVencer}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-card__info">
            <span className="kpi-card__label">Solo Lectura / Suspendidos</span>
            <span className="kpi-card__value" style={{ color: '#EF4444' }}>{totalSoloLectura}</span>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Empresa</th>
                <th>Plan</th>
                <th>Usuarios</th>
                <th>Productos</th>
                <th>Vencimiento</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {empresas.map((emp) => {
                const dias = getDaysDiff(emp.fecha_vencimiento);
                const isBusy = busyId === emp.id;
                let estadoBadge;
                if (emp.estado === 'suspendido') {
                  estadoBadge = <span className="badge badge--danger">Suspendido</span>;
                } else if (dias < -3) {
                  estadoBadge = <span className="badge badge--danger">Solo Lectura ({dias}d)</span>;
                } else if (dias < 0) {
                  estadoBadge = <span className="badge badge--warning">Gracia ({3 + dias}d rest.)</span>;
                } else if (dias <= 5) {
                  estadoBadge = <span className="badge badge--warning">Por vencer ({dias}d)</span>;
                } else {
                  estadoBadge = <span className="badge badge--success">Activo ({dias}d)</span>;
                }

                return (
                  <tr key={emp.id}>
                    <td>
                      <strong>{emp.nombre}</strong>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        {emp.rif || 'Sin RIF'} · <code>{emp.slug}</code>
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
                    <td>
                      {userCounts[emp.id] || 0} / {emp.planes?.max_usuarios ?? '—'}
                    </td>
                    <td>
                      {productCounts[emp.id] || 0}{emp.planes?.max_productos ? ` / ${emp.planes.max_productos}` : ''}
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
                        style={{ minHeight: '40px' }}
                      />
                    </td>
                    <td>{estadoBadge}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn--secondary btn--xs"
                          onClick={() => setEmpresaDetalle(emp)}
                          style={{ minHeight: '40px' }}
                        >
                          <HiOutlineEye /> Ver Info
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
                          className="btn btn--ghost btn--xs"
                          disabled={isBusy}
                          onClick={() =>
                            updateCompany(
                              emp.id,
                              { estado: emp.estado === 'activo' ? 'suspendido' : 'activo' },
                              emp.estado === 'activo' ? 'Empresa suspendida' : 'Empresa reactivada',
                            )
                          }
                          style={{ minHeight: '40px', color: emp.estado === 'activo' ? '#EF4444' : '#10B981' }}
                        >
                          {emp.estado === 'activo' ? <><HiOutlineLockClosed /> Suspender</> : <><HiOutlineLockOpen /> Activar</>}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {empresas.length === 0 && (
                <tr>
                  <td colSpan="7" className="table__empty">
                    {loading ? 'Cargando clientes...' : 'No hay clientes registrados'}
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
        empresa={empresaDetalle}
        usuarios={usuarios}
        productCount={empresaDetalle ? productCounts[empresaDetalle.id] || 0 : 0}
        onClose={() => setEmpresaDetalle(null)}
      />
    </div>
  );
}
