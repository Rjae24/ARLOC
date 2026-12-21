import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../../lib/supabase';
import { formatFecha } from '../../utils/formatters';
import { buildPaymentReminderUrl, buildTelUrl } from '../../utils/phoneUtils';
import {
  HiOutlineUsers,
  HiOutlineCube,
  HiOutlineBuildingOffice2,
  HiOutlinePhone,
  HiOutlineChatBubbleLeftRight,
  HiOutlineCheck,
} from 'react-icons/hi2';

export default function ModalDetalleEmpresa({
  empresa,
  usuarios = [],
  productCount = 0,
  diasParaVencer = null,
  onUpdated,
  onClose,
}) {
  const [nombre, setNombre] = useState('');
  const [rif, setRif] = useState('');
  const [telefono, setTelefono] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (empresa) {
      setNombre(empresa.nombre || '');
      setRif(empresa.rif || '');
      setTelefono(empresa.telefono || '');
    }
  }, [empresa]);

  if (!empresa) return null;

  const usuariosEmpresa = usuarios.filter((u) => u.empresa_id === empresa.id && !u.es_superadmin);
  const activos = usuariosEmpresa.filter((u) => u.activo).length;
  const waUrl = buildPaymentReminderUrl({ ...empresa, nombre, telefono }, diasParaVencer);
  const telUrl = buildTelUrl(telefono);

  async function handleSave(e) {
    e.preventDefault();
    if (!nombre.trim()) {
      toast.error('El nombre de la empresa es obligatorio');
      return;
    }
    setSaving(true);
    try {
      const { data, error } = await supabase.functions.invoke('manage-tenant', {
        body: {
          action: 'update_company',
          empresa_id: empresa.id,
          nombre: nombre.trim(),
          rif: rif.trim() || null,
          telefono: telefono.trim() || null,
        },
      });
      if (error) throw new Error(error.message || 'No se pudo actualizar la empresa');
      if (data?.error) throw new Error(data.error);
      toast.success('Datos de la empresa actualizados');
      if (onUpdated) await onUpdated();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '620px', width: '94%' }}>
        <div className="modal__header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.15rem' }}>
            <HiOutlineBuildingOffice2 style={{ color: 'var(--primary)' }} /> {empresa.nombre}
          </h2>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Cerrar">×</button>
        </div>

        <div className="modal__body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
            <div style={{ background: 'var(--bg-elevated)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Plan Actual</div>
              <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>{empresa.planes?.nombre || empresa.plan_id}</div>
            </div>
            <div style={{ background: 'var(--bg-elevated)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <HiOutlineUsers /> Usuarios Activos
              </div>
              <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>
                {activos} / {empresa.planes?.max_usuarios ?? '—'}
              </div>
            </div>
            <div style={{ background: 'var(--bg-elevated)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <HiOutlineCube /> Productos
              </div>
              <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>
                {productCount}{empresa.planes?.max_productos ? ` / ${empresa.planes.max_productos}` : ''}
              </div>
            </div>
          </div>

          {/* Botones rápidos de contacto / cobro */}
          {(waUrl || telUrl) && (
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--primary"
                  style={{ minHeight: '44px', flex: '1 1 200px', justifyContent: 'center', textDecoration: 'none' }}
                >
                  <HiOutlineChatBubbleLeftRight /> Recordar Pago por WhatsApp
                </a>
              )}
              {telUrl && (
                <a
                  href={telUrl}
                  className="btn btn--secondary"
                  style={{ minHeight: '44px', flex: '1 1 160px', justifyContent: 'center', textDecoration: 'none' }}
                >
                  <HiOutlinePhone /> Llamar ({telefono})
                </a>
              )}
            </div>
          )}

          {/* Editar datos de empresa */}
          <form
            onSubmit={handleSave}
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              borderRadius: '10px',
              padding: '0.9rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
            }}
          >
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Datos y Contacto de la Empresa
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label>Nombre del Negocio</label>
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                style={{ minHeight: '44px', fontSize: '16px' }}
                required
              />
            </div>
            <div className="form-row">
              <div className="form-group" style={{ margin: 0 }}>
                <label>RIF</label>
                <input
                  value={rif}
                  onChange={(e) => setRif(e.target.value)}
                  placeholder="J-12345678-9"
                  style={{ minHeight: '44px', fontSize: '16px' }}
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label>Teléfono / WhatsApp</label>
                <input
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="Ej: 0414-1234567"
                  style={{ minHeight: '44px', fontSize: '16px' }}
                />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn--primary" style={{ minHeight: '44px' }} disabled={saving}>
                <HiOutlineCheck /> {saving ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </form>

          <div>
            <h3 style={{ fontSize: '0.95rem', marginBottom: '0.5rem' }}>
              Usuarios de esta empresa ({usuariosEmpresa.length})
            </h3>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Correo</th>
                    <th>Rol</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {usuariosEmpresa.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.nombre_completo}</strong>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {u.created_at ? formatFecha(u.created_at) : ''}
                        </div>
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>{u.email}</td>
                      <td>
                        <span className={`badge badge--${u.rol === 'admin' ? 'primary' : u.rol === 'encargado' ? 'warning' : 'info'}`}>
                          {u.rol === 'admin' ? 'Dueño' : u.rol === 'encargado' ? 'Encargado' : 'Vendedor'}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${u.activo ? 'badge--success' : 'badge--danger'}`}>
                          {u.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {usuariosEmpresa.length === 0 && (
                    <tr>
                      <td colSpan="4" className="table__empty">Sin usuarios registrados</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <button type="button" className="btn btn--secondary btn--full" style={{ minHeight: '44px' }} onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
