import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function ProtectedRoute({
  children,
  requiereAdmin = false,
  requiereAdminOEncargado = false,
  requiereSuperAdmin = false,
  modulo = null,
}) {
  const { user, profile, loading, isAdmin, canManageBusiness, isSuperAdmin, hasModule, signOut } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
        <p>Cargando...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!profile) {
    return (
      <div className="loading-screen">
        <p style={{ color: 'var(--accent-red, #EF4444)', fontWeight: 600 }}>Error al cargar el perfil de usuario</p>
        <p style={{ fontSize: '0.875rem', opacity: 0.8, marginTop: '0.5rem' }}>
          No se pudo obtener la información de su cuenta en la base de datos.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ minHeight: '44px', padding: '0.5rem 1.25rem', borderRadius: '0.5rem', background: 'var(--primary)', color: '#fff', border: 'none', cursor: 'pointer' }}
          >
            Reintentar
          </button>
          <button
            type="button"
            onClick={() => signOut()}
            style={{ minHeight: '44px', padding: '0.5rem 1.25rem', borderRadius: '0.5rem', background: 'transparent', color: 'var(--text-primary)', border: '1px solid var(--border)', cursor: 'pointer' }}
          >
            Cerrar sesión / Cambiar cuenta
          </button>
        </div>
      </div>
    );
  }

  if (requiereSuperAdmin && !isSuperAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  if (requiereAdmin && !isAdmin) {
    return <Navigate to="/pos" replace />;
  }

  if (requiereAdminOEncargado && !canManageBusiness) {
    return <Navigate to="/pos" replace />;
  }

  if (modulo && !hasModule(modulo)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
