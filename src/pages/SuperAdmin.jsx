import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import ModalNuevaEmpresa from '../components/superadmin/ModalNuevaEmpresa';
import {
  HiOutlinePlus,
  HiOutlineArrowPath,
  HiOutlineShieldCheck,
  HiOutlineCalendarDays,
  HiOutlineLockClosed,
  HiOutlineLockOpen,
  HiOutlineSparkles,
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
  const [userCounts, setUserCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [seedingBeta, setSeedingBeta] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, planRes, usrRes] = await Promise.all([
        supabase.from('empresas').select('*, planes(id, nombre, max_usuarios, max_productos)').order('created_at', { ascending: true }),
        supabase.from('planes').select('*').order('max_usuarios', { ascending: true }),
        supabase.from('usuarios').select('id, empresa_id, activo'),
      ]);
      setEmpresas(empRes.data || []);
      setPlanes(planRes.data || []);
      const counts = {};
      (usrRes.data || []).forEach((u) => {
        if (u.activo) counts[u.empresa_id] = (counts[u.empresa_id] || 0) + 1;
      });
      setUserCounts(counts);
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

  async function handleEnsureBeta() {
    setSeedingBeta(true);
    try {
      const { data, error } = await supabase.functions.invoke('manage-tenant', {
        body: { action: 'ensure_beta_user' },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      toast.success(`Acceso Beta listo (${data.email})`);
    } catch (err) {
      toast.error(err.message || 'No se pudo inicializar usuario beta');
    } finally {
      setSeedingBeta(false);
    }
  }

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <HiOutlineShieldCheck style={{ color: 'var(--primary)' }} /> Panel SuperAdmin SaaS
          </h1>
          <p className="page__subtitle">
            Control de empresas, planes, fechas de pago y acceso al Modo Beta público
          </p>
        </div>
        <div className="page__actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={handleEnsureBeta}
            disabled={seedingBeta}
            style={{ minHeight: '44px' }}
          >
            <HiOutlineSparkles /> {seedingBeta ? 'Preparando...' : 'Asegurar Demo Beta'}
          </button>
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

      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Empresa</th>
                <th>Plan</th>
                <th>Usuarios</th>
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
                if (emp.es_beta_publica) {
                  estadoBadge = <span className="badge badge--info">Beta Pública</span>;
                } else if (emp.estado === 'suspendido') {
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
                        disabled={isBusy || emp.es_beta_publica}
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
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {emp.es_beta_publica ? (
                        'Sin vencimiento'
                      ) : (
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
                      )}
                    </td>
                    <td>{estadoBadge}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        {!emp.es_beta_publica && (
                          <>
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
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {empresas.length === 0 && (
                <tr>
                  <td colSpan="6" className="table__empty">
                    {loading ? 'Cargando empresas...' : 'No hay empresas registradas'}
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
    </div>
  );
}
