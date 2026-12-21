import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import ThemeToggle from '../components/common/ThemeToggle';
import ModalRegistroBeta from '../components/auth/ModalRegistroBeta';
import toast from 'react-hot-toast';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showBetaModal, setShowBetaModal] = useState(false);
  const { signIn } = useAuth();
  const navigate = useNavigate();

  async function doSignIn(targetEmail, targetPassword) {
    const res = await signIn(targetEmail, targetPassword);
    if (res?.profile?.es_superadmin) {
      navigate('/superadmin');
    } else {
      navigate('/dashboard');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Ingrese email y contraseña');
      return;
    }

    setLoading(true);
    try {
      await doSignIn(email, password);
      toast.success('¡Bienvenido!');
    } catch (error) {
      toast.error(error.message || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  }

  async function handleBetaRegistered({ email: betaEmail, password: betaPassword }) {
    setLoading(true);
    try {
      await doSignIn(betaEmail, betaPassword);
    } catch (error) {
      toast.error(error.message || 'Cuenta creada. Ahora inicia sesión con tus datos.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <ThemeToggle className="theme-toggle-btn--floating" showLabel={true} />
      <div className="login-card">
        <div className="login-card__header">
          <img src="/logo-arluc.jpg" alt="ARLUC" className="login-card__logo" />
          <h1 className="login-card__title">ARLUC System</h1>
          <p className="login-card__subtitle">Sistema de Facturación e Inventario</p>
        </div>

        <form onSubmit={handleSubmit} className="login-card__form">
          <div className="form-group">
            <label htmlFor="email">Correo Electrónico</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              autoComplete="email"
              disabled={loading}
              style={{ minHeight: '44px', fontSize: '16px' }}
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Contraseña</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              disabled={loading}
              style={{ minHeight: '44px', fontSize: '16px' }}
            />
          </div>

          <button type="submit" className="btn btn--primary btn--full" style={{ minHeight: '44px' }} disabled={loading}>
            {loading ? (
              <span className="btn__loading">
                <span className="loading-spinner loading-spinner--small" />
                Ingresando...
              </span>
            ) : (
              'Iniciar Sesión'
            )}
          </button>

          <button
            type="button"
            className="btn btn--secondary btn--full"
            style={{ minHeight: '44px', marginTop: '0.5rem' }}
            disabled={loading}
            onClick={() => setShowBetaModal(true)}
          >
            Crear Cuenta en Modo Beta (Hasta 50 productos)
          </button>
        </form>

        <p className="login-card__footer">
          ARLUC C.A. &copy; {new Date().getFullYear()}
        </p>
      </div>

      <ModalRegistroBeta
        show={showBetaModal}
        onClose={() => setShowBetaModal(false)}
        onRegistered={handleBetaRegistered}
      />
    </div>
  );
}
