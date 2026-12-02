import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import Login from './pages/Login';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const POS = lazy(() => import('./pages/POS'));
const CierreCaja = lazy(() => import('./pages/CierreCaja'));
const Inventario = lazy(() => import('./pages/Inventario'));
const HistorialOperacionesInventario = lazy(() => import('./pages/HistorialOperacionesInventario'));
const ReportesInventario = lazy(() => import('./pages/ReportesInventario'));
const Clientes = lazy(() => import('./pages/Clientes'));
const CuentasPorCobrar = lazy(() => import('./pages/CuentasPorCobrar'));
const ReportesCxC = lazy(() => import('./pages/ReportesCxC'));
const Proveedores = lazy(() => import('./pages/Proveedores'));
const OrdenesCompra = lazy(() => import('./pages/OrdenesCompra'));
const TasaCambio = lazy(() => import('./pages/TasaCambio'));
const Usuarios = lazy(() => import('./pages/Usuarios'));
const HistorialFacturas = lazy(() => import('./pages/HistorialFacturas'));
const Reportes = lazy(() => import('./pages/Reportes'));
const Configuracion = lazy(() => import('./pages/Configuracion'));
const LibroDiario = lazy(() => import('./pages/contabilidad/LibroDiario'));
const LibroMayor = lazy(() => import('./pages/contabilidad/LibroMayor'));
const PlanCuentas = lazy(() => import('./pages/contabilidad/PlanCuentas'));
const BalanceComprobacion = lazy(() => import('./pages/contabilidad/BalanceComprobacion'));
const EstadosFinancieros = lazy(() => import('./pages/contabilidad/EstadosFinancieros'));

function PageLoader() {
  return (
    <div className="loading-screen">
      <div className="loading-spinner" />
      <p>Cargando módulo...</p>
    </div>
  );
}

function AppRoutes() {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
        <p>Cargando ARLUC...</p>
      </div>
    );
  }

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={user && profile ? <Navigate to="/dashboard" /> : <Login />} />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/pos" element={<POS />} />
          <Route path="/cierre-caja" element={<CierreCaja />} />
          <Route path="/clientes" element={<Clientes />} />
          <Route path="/cuentas-por-cobrar" element={<CuentasPorCobrar />} />
          <Route path="/cuentas-por-cobrar/reportes" element={<ReportesCxC />} />

          {/* Admin-only routes */}
          <Route path="/reportes" element={<ProtectedRoute requiereAdmin><Reportes /></ProtectedRoute>} />
          <Route path="/inventario" element={<ProtectedRoute requiereAdmin><Inventario /></ProtectedRoute>} />
          <Route path="/inventario/operaciones" element={<ProtectedRoute requiereAdmin><HistorialOperacionesInventario /></ProtectedRoute>} />
          <Route path="/inventario/reportes" element={<ProtectedRoute requiereAdmin><ReportesInventario /></ProtectedRoute>} />
          <Route path="/proveedores" element={<ProtectedRoute requiereAdmin><Proveedores /></ProtectedRoute>} />
          <Route path="/ordenes-compra" element={<ProtectedRoute requiereAdmin><OrdenesCompra /></ProtectedRoute>} />
          <Route path="/tasa-cambio" element={<ProtectedRoute requiereAdmin><TasaCambio /></ProtectedRoute>} />
          <Route path="/contabilidad/plan-cuentas" element={<ProtectedRoute requiereAdmin><PlanCuentas /></ProtectedRoute>} />
          <Route path="/contabilidad/libro-diario" element={<ProtectedRoute requiereAdmin><LibroDiario /></ProtectedRoute>} />
          <Route path="/contabilidad/libro-mayor" element={<ProtectedRoute requiereAdmin><LibroMayor /></ProtectedRoute>} />
          <Route path="/contabilidad/balance-comprobacion" element={<ProtectedRoute requiereAdmin><BalanceComprobacion /></ProtectedRoute>} />
          <Route path="/contabilidad/estados-financieros" element={<ProtectedRoute requiereAdmin><EstadosFinancieros /></ProtectedRoute>} />
          <Route path="/usuarios" element={<ProtectedRoute requiereAdmin><Usuarios /></ProtectedRoute>} />
          <Route path="/historial" element={<ProtectedRoute requiereAdmin><HistorialFacturas /></ProtectedRoute>} />
          <Route path="/configuracion" element={<ProtectedRoute requiereAdmin><Configuracion /></ProtectedRoute>} />
        </Route>

        <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3000,
              style: {
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border)',
                boxShadow: 'var(--card-shadow)',
              },
              success: { iconTheme: { primary: '#22C55E', secondary: 'var(--bg-elevated)' } },
              error: { iconTheme: { primary: '#EF4444', secondary: 'var(--bg-elevated)' } },
            }}
          />
          <AppRoutes />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
