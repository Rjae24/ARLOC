import { useState } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { HiOutlinePhone } from 'react-icons/hi2';

export default function RequirePhoneModal() {
  const { profile, empresa, isAdmin, isSuperAdmin, refreshProfile } = useAuth();
  const [telefono, setTelefono] = useState('');
  const [saving, setSaving] = useState(false);

  const shouldShow =
    isAdmin &&
    !isSuperAdmin &&
    !profile?.debe_cambiar_clave &&
    empresa &&
    !empresa.es_beta_publica &&
    !empresa.telefono?.trim();

  if (!shouldShow) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    const digits = telefono.replace(/\D/g, '');
    if (digits.length < 7) {
      toast.error('Ingresa un número de teléfono o WhatsApp válido (mínimo 7 dígitos)');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.rpc('actualizar_telefono_contacto', {
        p_telefono: telefono.trim(),
      });
      if (error) throw error;
      toast.success('Teléfono de contacto guardado correctamente');
      await refreshProfile();
    } catch (err) {
      toast.error(err.message || 'No se pudo guardar el teléfono de contacto');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" style={{ zIndex: 1990 }}>
      <div className="modal" style={{ maxWidth: '440px', width: '92%' }}>
        <div className="modal__header">
          <h3 className="modal__title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <HiOutlinePhone style={{ color: 'var(--primary)' }} /> Registra tu teléfono de contacto
          </h3>
        </div>
        <form
          onSubmit={handleSubmit}
          className="modal__body"
          style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}
        >
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', margin: 0 }}>
            Para continuar, ARLUC necesita el <strong>número de teléfono / WhatsApp del dueño</strong> para avisos de cobro, renovaciones y soporte.
            Este número es <strong>independiente</strong> del teléfono comercial que aparece en tus facturas.
          </p>
          <div className="form-group" style={{ margin: 0 }}>
            <label htmlFor="owner-billing-phone">Teléfono / WhatsApp para cobros *</label>
            <input
              id="owner-billing-phone"
              type="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="Ej: 0414-1234567"
              style={{ minHeight: '44px', fontSize: '16px' }}
              disabled={saving}
              required
            />
          </div>
          <button
            type="submit"
            className="btn btn--primary btn--full"
            style={{ minHeight: '48px' }}
            disabled={saving}
          >
            {saving ? 'Guardando...' : 'Guardar y continuar'}
          </button>
        </form>
      </div>
    </div>
  );
}
