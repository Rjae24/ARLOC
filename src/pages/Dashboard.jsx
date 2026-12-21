import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { fetchTasaBCV } from '../services/bcvService';
import { formatTasa, formatFecha } from '../utils/formatters';
import ResumenKPIs from '../components/dashboard/ResumenKPIs';
import CalendarioVentasMes from '../components/dashboard/CalendarioVentasMes';
import ModalAlertasStock from '../components/dashboard/ModalAlertasStock';
import ResumenChartsSection, { TopProductosChart } from '../components/dashboard/ResumenChartsSection';
import VendedorDashboard from '../components/dashboard/VendedorDashboard';
import AsistenciaWidget from '../components/asistencia/AsistenciaWidget';
import {
  HiOutlineExclamationTriangle,
  HiOutlineArrowPath,
  HiOutlineArrowRight,
  HiOutlineArrowDownTray,
} from 'react-icons/hi2';

export default function Dashboard() {
  const navigate = useNavigate();
  const { profile, canManageBusiness, isEncargado } = useAuth();
  const isAdmin = canManageBusiness;
  const [stats, setStats] = useState({
    ventasHoy: 0,
    ventasSemana: 0,
    ventasMes: 0,
    facturasHoy: 0,
    facturasSemana: 0,
    facturasMes: 0,
    tasaActual: null,
    productosStockBajo: [],
  });
  const [facturasMes, setFacturasMes] = useState([]);
  const [ventasDiarias, setVentasDiarias] = useState([]);
  const [topProductos, setTopProductos] = useState([]);
  const [vendedoresStats, setVendedoresStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncingBCV, setSyncingBCV] = useState(false);
  const [showStockModal, setShowStockModal] = useState(false);

  const fetchStats = useCallback(async () => {
    try {
      const now = new Date();
      const hoyInicio = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const semanaInicio = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay()).toISOString();
      const mesInicio = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      const hace30Dias = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30).toISOString();

      const vendedorId = !isAdmin ? profile?.id : null;

      let qHoy = supabase.from('facturas').select('total_usd').gte('fecha_emision', hoyInicio).eq('estado', 'emitida');
      const qTasa = supabase.from('tasas_cambio').select('*').order('fecha_registro', { ascending: false }).limit(1).maybeSingle();

      if (!isAdmin) {
        if (vendedorId) qHoy = qHoy.eq('vendedor_id', vendedorId);
        const [{ data: ventasHoyData }, { data: tasaData }] = await Promise.all([qHoy, qTasa]);
        const sumTotal = (arr) => (arr || []).reduce((sum, f) => sum + (parseFloat(f.total_usd) || 0), 0);
        setStats({
          ventasHoy: sumTotal(ventasHoyData),
          ventasSemana: 0,
          ventasMes: 0,
          facturasHoy: ventasHoyData?.length || 0,
          facturasSemana: 0,
          facturasMes: 0,
          tasaActual: tasaData,
          productosStockBajo: [],
        });
        setFacturasMes([]);
        setVentasDiarias([]);
        setTopProductos([]);
        setVendedoresStats([]);
        return;
      }

      const qSemana = supabase.from('facturas').select('total_usd').gte('fecha_emision', semanaInicio).eq('estado', 'emitida');
      const qMes = supabase.from('facturas').select('id, numero_factura, total_usd, total_bs, fecha_emision, vendedor_id').gte('fecha_emision', mesInicio).eq('estado', 'emitida');
      const qDiarias = supabase.from('facturas').select('total_usd, fecha_emision').gte('fecha_emision', hace30Dias).eq('estado', 'emitida').order('fecha_emision');
      const qProds = supabase.from('productos').select('id, nombre, sku, stock, stock_minimo, precio_usd').eq('activo', true);
      const qVendedores = supabase.from('usuarios').select('id, nombre_completo').eq('rol', 'vendedor').eq('activo', true);
      const qDetalles = supabase
        .from('detalles_factura')
        .select('producto_nombre, cantidad, facturas!inner(estado, fecha_emision, vendedor_id)')
        .eq('facturas.estado', 'emitida')
        .gte('facturas.fecha_emision', hace30Dias)
        .limit(500);

      const [
        { data: ventasHoyData },
        { data: ventasSemanaData },
        { data: ventasMesData },
        { data: facturasDiarias },
        { data: tasaData },
        { data: allProds },
        { data: vendedoresData },
        { data: detallesData },
      ] = await Promise.all([qHoy, qSemana, qMes, qDiarias, qTasa, qProds, qVendedores, qDetalles]);

      const sumTotal = (arr) => (arr || []).reduce((sum, f) => sum + (parseFloat(f.total_usd) || 0), 0);
      const productosStockBajo = (allProds || [])
        .filter((p) => Number(p.stock) <= Number(p.stock_minimo))
        .sort((a, b) => Number(a.stock) - Number(b.stock));

      setStats({
        ventasHoy: sumTotal(ventasHoyData),
        ventasSemana: sumTotal(ventasSemanaData),
        ventasMes: sumTotal(ventasMesData),
        facturasHoy: ventasHoyData?.length || 0,
        facturasSemana: ventasSemanaData?.length || 0,
        facturasMes: ventasMesData?.length || 0,
        tasaActual: tasaData,
        productosStockBajo,
      });

      setFacturasMes(ventasMesData || []);

      const porDia = {};
      (facturasDiarias || []).forEach((f) => {
        const dia = new Date(f.fecha_emision).toLocaleDateString('es-VE', { day: '2-digit', month: 'short' });
        porDia[dia] = (porDia[dia] || 0) + parseFloat(f.total_usd);
      });
      setVentasDiarias(Object.entries(porDia).map(([dia, total]) => ({ dia, total: parseFloat(total.toFixed(2)) })));

      const productoCount = {};
      (detallesData || []).forEach((d) => {
        productoCount[d.producto_nombre] = (productoCount[d.producto_nombre] || 0) + d.cantidad;
      });
      const topProds = Object.entries(productoCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([nombre, cantidad]) => ({ nombre, cantidad }));
      setTopProductos(topProds);

      if (isAdmin && vendedoresData) {
        const vendStats = (vendedoresData || [])
          .map((v) => {
            const ventasVend = (ventasMesData || []).filter((f) => f.vendedor_id === v.id);
            return {
              nombre: v.nombre_completo,
              total: ventasVend.reduce((sum, f) => sum + parseFloat(f.total_usd), 0),
              facturas: ventasVend.length,
            };
          })
          .sort((a, b) => b.total - a.total);
        setVendedoresStats(vendStats);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, profile?.id]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  async function handleSincronizarBCV(e) {
    e.stopPropagation();
    setSyncingBCV(true);
    try {
      toast.loading('Consultando BCV...', { id: 'resumen-bcv' });
      const bcv = await fetchTasaBCV();
      if (!bcv.tasa_usd) throw new Error('No se obtuvo tasa');
      const valor = parseFloat(bcv.tasa_usd.toFixed(2));
      const hoy = new Date().toISOString().split('T')[0];

      const { data: existing } = await supabase
        .from('tasas_cambio')
        .select('id')
        .eq('fecha_registro', hoy)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('tasas_cambio')
          .update({ tasa_usd_bs: valor, registrado_por: profile?.id })
          .eq('id', existing.id);
      } else {
        await supabase
          .from('tasas_cambio')
          .insert({ tasa_usd_bs: valor, fecha_registro: hoy, registrado_por: profile?.id });
      }
      await fetchStats();
      toast.success(`Tasa BCV actualizada: Bs ${formatTasa(valor)}`, { id: 'resumen-bcv' });
    } catch (err) {
      toast.error(`Error BCV: ${err.message}`, { id: 'resumen-bcv' });
    } finally {
      setSyncingBCV(false);
    }
  }

  if (loading) {
    return (
      <div className="page-loading">
        <div className="loading-spinner" />
        <p>Cargando resumen operativo...</p>
      </div>
    );
  }

  const tasaValor = Number(stats.tasaActual?.tasa_usd_bs || 0);

  if (!isAdmin) {
    return (
      <VendedorDashboard
        profile={profile}
        stats={stats}
        tasaValor={tasaValor}
        onRefresh={fetchStats}
      />
    );
  }

  const agotadosCount = stats.productosStockBajo.filter((p) => Number(p.stock) <= 0).length;
  const bajosCount = stats.productosStockBajo.length - agotadosCount;

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">{isAdmin ? 'Resumen General' : 'Mi Resumen'}</h1>
          <p className="page__subtitle">
            ¡Hola, {profile?.nombre_completo}! — {formatFecha(new Date(), true)}
          </p>
        </div>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={fetchStats}
          style={{ minHeight: '44px' }}
        >
          <HiOutlineArrowPath /> Actualizar
        </button>
      </div>

      {isEncargado && <AsistenciaWidget />}

      <ResumenKPIs
        stats={stats}
        isAdmin={isAdmin}
        tasaValor={tasaValor}
        syncingBCV={syncingBCV}
        onSincronizarBCV={handleSincronizarBCV}
      />

      {/* Calendario de Ventas del Mes + Alertas de Stock Compactas */}
      <div className="dashboard-grid">
        <div className="dashboard-grid__chart">
          <CalendarioVentasMes
            facturasMesActual={facturasMes}
            isAdmin={isAdmin}
            vendedorId={profile?.id}
            tasaValor={tasaValor}
          />
        </div>

        {isAdmin ? (
          <div className="card dashboard-grid__side" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h3 className="card__title" style={{ margin: 0 }}>
                <HiOutlineExclamationTriangle className="text-warning" />
                Alertas de Stock ({stats.productosStockBajo.length})
              </h3>
              <button
                type="button"
                className="btn btn--outline btn--xs"
                onClick={() => setShowStockModal(true)}
                disabled={stats.productosStockBajo.length === 0}
                style={{ minHeight: '38px', borderColor: '#10B981', color: '#10B981', fontWeight: 600 }}
              >
                <HiOutlineArrowDownTray /> Ver / Exportar
              </button>
            </div>

            {stats.productosStockBajo.length > 0 && (
              <div style={{ display: 'flex', gap: '0.5rem', fontSize: '0.75rem' }}>
                <span className="badge badge--danger">{agotadosCount} agotado(s)</span>
                <span className="badge badge--warning">{bajosCount} por agotarse</span>
              </div>
            )}

            {stats.productosStockBajo.length === 0 ? (
              <p className="card__empty">Todo el inventario está en niveles óptimos.</p>
            ) : (
              <div
                className="stock-alerts"
                style={{
                  maxHeight: '310px',
                  overflowY: 'auto',
                  paddingRight: '4px',
                }}
              >
                {stats.productosStockBajo.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="stock-alert-item"
                    onClick={() => setShowStockModal(true)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: 'transparent',
                      border: 'none',
                      borderBottom: '1px solid var(--border)',
                      cursor: 'pointer',
                      minHeight: '44px',
                    }}
                    title="Clic para abrir modal de alertas y exportar"
                  >
                    <div>
                      <span className="stock-alert-item__name">{p.nombre}</span>
                      <span className="stock-alert-item__sku">{p.sku}</span>
                    </div>
                    <span
                      className={`stock-alert-item__count ${
                        Number(p.stock) <= 0 ? 'stock-alert-item__count--danger' : 'stock-alert-item__count--warning'
                      }`}
                    >
                      {p.stock} / {p.stock_minimo}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => navigate('/inventario')}
              style={{ minHeight: '44px', justifyContent: 'center', marginTop: 'auto' }}
            >
              Ir a Inventario <HiOutlineArrowRight />
            </button>
          </div>
        ) : (
          <TopProductosChart topProductos={topProductos} isAdmin={false} />
        )}
      </div>

      <ResumenChartsSection
        ventasDiarias={ventasDiarias}
        topProductos={topProductos}
        vendedoresStats={vendedoresStats}
        isAdmin={isAdmin}
      />

      <ModalAlertasStock
        isOpen={showStockModal}
        onClose={() => setShowStockModal(false)}
        productosStockBajo={stats.productosStockBajo}
        tasaValor={tasaValor}
      />
    </div>
  );
}
