import { useState } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../../lib/supabase';
import { HiOutlineSparkles } from 'react-icons/hi2';

export default function ModalRegistroBeta({ show, onClose, onRegistered }) {
  const [form, setForm] = useState({
    nombre_empresa: '',
    rif: '',
    telefono: '',
    nombre_dueno: '',
    email: '',
    password: '',
  });
  const [saving, setSaving] = useState(false);

  if (!show) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.nombre_empresa.trim() || !form.nombre_dueno.trim() || !form.email.trim() || form.password.length < 6) {
      toast.error('Complete todos los campos obligatorios (clave mín. 6 caracteres)');
      return;
    }

    setSaving(true);
    try {
      const { data, error } = await supabase.functions.invoke('register-beta', {
        body: {
          nombre_empresa: form.nombre_empresa.trim(),
          rif: form.rif.trim(),
          telefono: form.telefono.trim(),
          nombre_dueno: form.nombre_dueno.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
        },
      });
      if (error) throw new Error(error.message || 'No se pudo crear la cuenta');
      if (data?.error) throw new Error(data.error);

      toast.success('¡Empresa Beta creada! Iniciando sesión...');
      const creds = { email: form.email.trim().toLowerCase(), password: form.password };
      setForm({ nombre_empresa: '', rif: '', telefono: '', nombre_dueno: '', email: '', password: '' });
      onClose();
      await onRegistered(creds);
    } catch (err) {
      toast.error(err.message || 'Error al registrar la empresa en Modo Beta');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px', width: '94%' }}>
        <div className="modal__header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '1.15rem' }}>
            <HiOutlineSparkles style={{ color: 'var(--primary)' }} /> Crear Empresa en Modo Beta
          </h2>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Cerrar">×</button>
        </div>
        <form onSubmit={handleSubmit} className="modal__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
            Obtén tu propia cuenta aislada para probar ARLUC (hasta <strong>50 productos</strong> y <strong>3 usuarios</strong> por 30 días).
          </p>

          <div className="form-group">
            <label htmlFor="beta-empresa">Nombre de tu negocio *</label>
            <input
              id="beta-empresa"
              value={form.nombre_empresa}
              onChange={(e) => setForm({ ...form, nombre_empresa: e.target.value })}
              placeholder="Ej: Bodega Mi Esquina"
              style={{ minHeight: '44px', fontSize: '16px' }}
              disabled={saving}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="beta-rif">RIF (opcional)</label>
              <input
                id="beta-rif"
                value={form.rif}
                onChange={(e) => setForm({ ...form, rif: e.target.value })}
                placeholder="Ej: J-12345678-9"
                style={{ minHeight: '44px', fontSize: '16px' }}
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label htmlFor="beta-telefono">Teléfono / WhatsApp *</label>
              <input
                id="beta-telefono"
                type="tel"
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                placeholder="Ej: 0414-1234567"
                style={{ minHeight: '44px', fontSize: '16px' }}
                disabled={saving}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="beta-dueno">Tu nombre completo *</label>
            <input
              id="beta-dueno"
              value={form.nombre_dueno}
              onChange={(e) => setForm({ ...form, nombre_dueno: e.target.value })}
              placeholder="Ej: María Pérez"
              style={{ minHeight: '44px', fontSize: '16px' }}
              disabled={saving}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="beta-email">Correo electrónico *</label>
            <input
              id="beta-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="correo@tunegocio.com"
              autoComplete="email"
              style={{ minHeight: '44px', fontSize: '16px' }}
              disabled={saving}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="beta-pass">Contraseña *</label>
            <input
              id="beta-pass"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Mínimo 6 caracteres"
              minLength={6}
              autoComplete="new-password"
              style={{ minHeight: '44px', fontSize: '16px' }}
              disabled={saving}
              required
            />
          </div>

          <button type="submit" className="btn btn--primary btn--full" style={{ minHeight: '48px' }} disabled={saving}>
            {saving ? 'Creando cuenta...' : 'Crear mi cuenta Beta'}
          </button>
        </form>
      </div>
    </div>
  );
}
