import { useState } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../../lib/supabase';

export default function ModalNuevaEmpresa({ show, planes = [], onClose, onCreated }) {
  const defaultDue = new Date();
  defaultDue.setDate(defaultDue.getDate() + 30);

  const [form, setForm] = useState({
    nombre: '',
    rif: '',
    telefono: '',
    plan_id: 'basico',
    fecha_vencimiento: defaultDue.toISOString().slice(0, 10),
    owner_nombre: '',
    owner_email: '',
    owner_password: '',
  });
  const [saving, setSaving] = useState(false);

  if (!show) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.nombre.trim() || !form.owner_email.trim() || form.owner_password.length < 6) {
      toast.error('Complete nombre de empresa, email y clave (mín. 6 caracteres)');
      return;
    }
    setSaving(true);
    try {
      const { data, error } = await supabase.functions.invoke('manage-tenant', {
        body: {
          action: 'create_company',
          ...form,
        },
      });
      if (error) throw new Error(error.message || 'Error al crear empresa');
      if (data?.error) throw new Error(data.error);

      toast.success(`Empresa "${form.nombre}" creada con éxito`);
      setForm({
        nombre: '',
        rif: '',
        telefono: '',
        plan_id: 'basico',
        fecha_vencimiento: defaultDue.toISOString().slice(0, 10),
        owner_nombre: '',
        owner_email: '',
        owner_password: '',
      });
      onCreated();
      onClose();
    } catch (err) {
      toast.error(err.message || 'No se pudo crear la empresa');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px', width: '94%' }}>
        <div className="modal__header">
          <h2>Nueva Empresa / Cliente SaaS</h2>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Cerrar">×</button>
        </div>
        <form onSubmit={handleSubmit} className="modal__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div className="form-group">
            <label>Nombre del Negocio *</label>
            <input
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              placeholder="Ej: Bodega La Esquina"
              style={{ minHeight: '44px', fontSize: '16px' }}
              required
            />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>RIF (opcional)</label>
              <input
                value={form.rif}
                onChange={(e) => setForm({ ...form, rif: e.target.value })}
                placeholder="J-12345678-9"
                style={{ minHeight: '44px', fontSize: '16px' }}
              />
            </div>
            <div className="form-group">
              <label>Plan *</label>
              <select
                value={form.plan_id}
                onChange={(e) => setForm({ ...form, plan_id: e.target.value })}
                style={{ minHeight: '44px', fontSize: '16px' }}
              >
                {planes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} ({p.max_usuarios} usuarios{p.max_productos ? `, ${p.max_productos} prods` : ''})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Teléfono / WhatsApp *</label>
              <input
                type="tel"
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                placeholder="Ej: 0414-1234567"
                style={{ minHeight: '44px', fontSize: '16px' }}
                required
              />
            </div>
            <div className="form-group">
              <label>Fecha de Próximo Pago / Vencimiento *</label>
              <input
                type="date"
                value={form.fecha_vencimiento}
                onChange={(e) => setForm({ ...form, fecha_vencimiento: e.target.value })}
                style={{ minHeight: '44px', fontSize: '16px', colorScheme: 'dark' }}
                required
              />
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '0.25rem 0' }} />
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0, fontWeight: 600 }}>
            Credenciales iniciales del Dueño (deberá cambiar la clave al ingresar)
          </p>
          <div className="form-group">
            <label>Nombre del Dueño *</label>
            <input
              value={form.owner_nombre}
              onChange={(e) => setForm({ ...form, owner_nombre: e.target.value })}
              placeholder="Ej: Juan Pérez"
              style={{ minHeight: '44px', fontSize: '16px' }}
              required
            />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Correo Electrónico *</label>
              <input
                type="email"
                value={form.owner_email}
                onChange={(e) => setForm({ ...form, owner_email: e.target.value })}
                placeholder="dueno@negocio.com"
                style={{ minHeight: '44px', fontSize: '16px' }}
                required
              />
            </div>
            <div className="form-group">
              <label>Clave Temporal *</label>
              <input
                type="text"
                value={form.owner_password}
                onChange={(e) => setForm({ ...form, owner_password: e.target.value })}
                placeholder="Mín. 6 caracteres"
                minLength={6}
                style={{ minHeight: '44px', fontSize: '16px' }}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn btn--primary btn--full" style={{ minHeight: '48px' }} disabled={saving}>
            {saving ? 'Creando empresa...' : 'Crear Empresa y Usuario Dueño'}
          </button>
        </form>
      </div>
    </div>
  );
}
