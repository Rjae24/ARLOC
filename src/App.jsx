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
const Asistencia = lazy(() => import('./pages/Asistencia'));
const SuperAdmin = lazy(() => import('./pages/SuperAdmin'));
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
  const { user, profile, isSuperAdmin, loading } = useAuth();
  const homePath = isSuperAdmin ? '/superadmin' : '/dashboard';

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
        <Route path="/login" element={user && profile ? <Navigate to={homePath} /> : <Login />} />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={isSuperAdmin ? <Navigate to="/superadmin" replace /> : <Dashboard />} />
          <Route path="/pos" element={<ProtectedRoute modulo="pos"><POS /></ProtectedRoute>} />
          <Route path="/cierre-caja" element={<ProtectedRoute modulo="cierre_caja"><CierreCaja /></ProtectedRoute>} />
          <Route path="/clientes" element={<ProtectedRoute modulo="clientes"><Clientes /></ProtectedRoute>} />
          <Route path="/cuentas-por-cobrar" element={<ProtectedRoute modulo="cxc"><CuentasPorCobrar /></ProtectedRoute>} />
          <Route path="/cuentas-por-cobrar/reportes" element={<ProtectedRoute modulo="cxc"><ReportesCxC /></ProtectedRoute>} />

          {/* Admin + Encargado routes */}
          <Route path="/reportes" element={<ProtectedRoute requiereAdminOEncargado modulo="reportes"><Reportes /></ProtectedRoute>} />
          <Route path="/inventario" element={<ProtectedRoute requiereAdminOEncargado modulo="inventario"><Inventario /></ProtectedRoute>} />
          <Route path="/inventario/operaciones" element={<ProtectedRoute requiereAdminOEncargado modulo="inventario"><HistorialOperacionesInventario /></ProtectedRoute>} />
          <Route path="/inventario/reportes" element={<ProtectedRoute requiereAdminOEncargado modulo="reportes"><ReportesInventario /></ProtectedRoute>} />
          <Route path="/proveedores" element={<ProtectedRoute requiereAdminOEncargado modulo="proveedores"><Proveedores /></ProtectedRoute>} />
          <Route path="/ordenes-compra" element={<ProtectedRoute requiereAdminOEncargado modulo="ordenes_compra"><OrdenesCompra /></ProtectedRoute>} />
          <Route path="/tasa-cambio" element={<ProtectedRoute requiereAdminOEncargado modulo="tasa_cambio"><TasaCambio /></ProtectedRoute>} />
          <Route path="/historial" element={<ProtectedRoute requiereAdminOEncargado modulo="historial"><HistorialFacturas /></ProtectedRoute>} />
          <Route path="/asistencia" element={<ProtectedRoute requiereAdminOEncargado modulo="asistencia"><Asistencia /></ProtectedRoute>} />

          {/* Contabilidad (oculta hasta lanzamiento oficial del Plan Full) */}
          <Route path="/contabilidad/plan-cuentas" element={<ProtectedRoute requiereAdmin modulo="contabilidad"><PlanCuentas /></ProtectedRoute>} />
          <Route path="/contabilidad/libro-diario" element={<ProtectedRoute requiereAdmin modulo="contabilidad"><LibroDiario /></ProtectedRoute>} />
          <Route path="/contabilidad/libro-mayor" element={<ProtectedRoute requiereAdmin modulo="contabilidad"><LibroMayor /></ProtectedRoute>} />
          <Route path="/contabilidad/balance-comprobacion" element={<ProtectedRoute requiereAdmin modulo="contabilidad"><BalanceComprobacion /></ProtectedRoute>} />
          <Route path="/contabilidad/estados-financieros" element={<ProtectedRoute requiereAdmin modulo="contabilidad"><EstadosFinancieros /></ProtectedRoute>} />

          {/* Admin-only routes */}
          <Route path="/usuarios" element={<ProtectedRoute requiereAdmin><Usuarios /></ProtectedRoute>} />
          <Route path="/configuracion" element={<ProtectedRoute requiereAdmin modulo="configuracion"><Configuracion /></ProtectedRoute>} />

          {/* SuperAdmin-only route */}
          <Route path="/superadmin" element={<ProtectedRoute requiereSuperAdmin><SuperAdmin /></ProtectedRoute>} />
        </Route>

        <Route path="*" element={<Navigate to={user ? homePath : '/login'} />} />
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
