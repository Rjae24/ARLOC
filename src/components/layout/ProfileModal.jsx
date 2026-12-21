import { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { HiOutlineCamera, HiOutlineUserCircle, HiOutlineCheck } from 'react-icons/hi2';

export default function ProfileModal({ show, onClose }) {
  const { user, profile, refreshProfile } = useAuth();
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (show && profile) {
      setNombre(profile.nombre_completo || '');
      setTelefono(profile.telefono || '');
      setEmail(profile.email || user?.email || '');
      setAvatarUrl(profile.avatar_url || '');
      setNewPassword('');
      setConfirmPassword('');
    }
  }, [show, profile, user?.email]);

  if (!show) return null;

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Solo se permiten imágenes JPG, PNG o WebP');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('La imagen no debe superar los 2 MB');
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('avatars')
        .upload(path, file, { upsert: true, contentType: file.type });

      if (uploadErr) throw uploadErr;

      const { data: publicData } = supabase.storage.from('avatars').getPublicUrl(path);
      if (publicData?.publicUrl) {
        setAvatarUrl(publicData.publicUrl);
        toast.success('Foto cargada. Haz clic en "Guardar cambios" para confirmar.');
      }
    } catch (err) {
      toast.error(err.message || 'No se pudo subir la foto');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!nombre.trim()) {
      toast.error('El nombre completo es obligatorio');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      toast.error('Ingresa un correo electrónico válido');
      return;
    }
    if (newPassword) {
      if (newPassword.length < 6) {
        toast.error('La nueva contraseña debe tener al menos 6 caracteres');
        return;
      }
      if (newPassword !== confirmPassword) {
        toast.error('Las contraseñas no coinciden');
        return;
      }
    }

    setSaving(true);
    try {
      const { data, error } = await supabase.functions.invoke('update-profile', {
        body: {
          nombre_completo: nombre.trim(),
          telefono: telefono.trim() || null,
          email: email.trim().toLowerCase(),
          avatar_url: avatarUrl || null,
          ...(newPassword ? { new_password: newPassword } : {}),
        },
      });
      if (error) throw new Error(error.message || 'Error al actualizar el perfil');
      if (data?.error) throw new Error(data.error);

      if (data?.emailChanged) {
        await supabase.auth.refreshSession();
      }
      await refreshProfile();
      toast.success('Perfil actualizado correctamente');
      onClose();
    } catch (err) {
      toast.error(err.message || 'No se pudo guardar el perfil');
    } finally {
      setSaving(false);
    }
  }

  const initial = (nombre || profile?.nombre_completo || 'U').charAt(0).toUpperCase();

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1950 }}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px', width: '94%' }}>
        <div className="modal__header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.15rem' }}>
            <HiOutlineUserCircle style={{ color: 'var(--primary)' }} /> Mi Perfil
          </h2>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Cerrar">×</button>
        </div>

        <form onSubmit={handleSubmit} className="modal__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {/* Foto de perfil */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <div
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                overflow: 'hidden',
                background: 'var(--primary)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.75rem',
                fontWeight: 700,
                flexShrink: 0,
                border: '2px solid var(--border)',
              }}
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                initial
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                style={{ minHeight: '44px' }}
                disabled={uploading || saving}
                onClick={() => fileRef.current?.click()}
              >
                <HiOutlineCamera /> {uploading ? 'Subiendo...' : 'Cambiar foto'}
              </button>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                JPG, PNG o WebP (máx. 2 MB)
              </span>
            </div>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label htmlFor="prof-nombre">Nombre completo *</label>
            <input
              id="prof-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              style={{ minHeight: '44px', fontSize: '16px' }}
              disabled={saving}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group" style={{ margin: 0 }}>
              <label htmlFor="prof-tel">Teléfono</label>
              <input
                id="prof-tel"
                type="tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Ej: 0414-1234567"
                style={{ minHeight: '44px', fontSize: '16px' }}
                disabled={saving}
              />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label htmlFor="prof-email">Correo electrónico *</label>
              <input
                id="prof-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ minHeight: '44px', fontSize: '16px' }}
                disabled={saving}
                required
              />
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '0.15rem 0' }} />
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
            Cambiar contraseña (opcional — déjalo en blanco para mantener la actual)
          </div>
          <div className="form-row">
            <div className="form-group" style={{ margin: 0 }}>
              <label htmlFor="prof-pass">Nueva contraseña</label>
              <input
                id="prof-pass"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mín. 6 caracteres"
                autoComplete="new-password"
                style={{ minHeight: '44px', fontSize: '16px' }}
                disabled={saving}
              />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label htmlFor="prof-pass-confirm">Confirmar</label>
              <input
                id="prof-pass-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite la clave"
                autoComplete="new-password"
                style={{ minHeight: '44px', fontSize: '16px' }}
                disabled={saving}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.25rem' }}>
            <button type="button" className="btn btn--secondary" style={{ minHeight: '44px', flex: 1 }} onClick={onClose} disabled={saving}>
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary" style={{ minHeight: '44px', flex: 2 }} disabled={saving || uploading}>
              <HiOutlineCheck /> {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
