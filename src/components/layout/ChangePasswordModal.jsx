import { useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { HiOutlineKey } from 'react-icons/hi2';

export default function ChangePasswordModal() {
  const { profile, updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  if (!profile?.debe_cambiar_clave) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (password.length < 6) {
      toast.error('La nueva contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (password !== confirm) {
      toast.error('Las contraseñas no coinciden');
      return;
    }
    setSaving(true);
    try {
      await updatePassword(password);
      toast.success('Contraseña actualizada correctamente');
      setPassword('');
      setConfirm('');
    } catch (err) {
      toast.error(err.message || 'No se pudo actualizar la contraseña');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" style={{ zIndex: 2000 }}>
      <div className="modal" style={{ maxWidth: '420px', width: '92%' }}>
        <div className="modal__header">
          <h3 className="modal__title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <HiOutlineKey style={{ color: 'var(--primary)' }} /> Cambia tu contraseña inicial
          </h3>
        </div>
        <form onSubmit={handleSubmit} className="modal__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', margin: 0 }}>
            Por seguridad, debes establecer una contraseña personal para tu cuenta antes de continuar.
          </p>
          <div className="form-group">
            <label htmlFor="new-pass">Nueva contraseña</label>
            <input
              id="new-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              style={{ minHeight: '44px', fontSize: '16px' }}
              disabled={saving}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="confirm-pass">Confirmar contraseña</label>
            <input
              id="confirm-pass"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repite la contraseña"
              style={{ minHeight: '44px', fontSize: '16px' }}
              disabled={saving}
              required
            />
          </div>
          <button
            type="submit"
            className="btn btn--primary btn--full"
            style={{ minHeight: '44px' }}
            disabled={saving}
          >
            {saving ? 'Guardando...' : 'Guardar nueva contraseña'}
          </button>
        </form>
      </div>
    </div>
  );
}
