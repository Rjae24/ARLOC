import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { formatUSD, formatBs, formatTasa, formatFecha } from '../../utils/formatters';
import AsistenciaWidget from '../asistencia/AsistenciaWidget';
import {
  HiOutlineBanknotes,
  HiOutlineShoppingCart,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
  HiOutlineCurrencyDollar,
} from 'react-icons/hi2';

export default function VendedorDashboard({ profile, stats, tasaValor, onRefresh }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [productos, setProductos] = useState([]);
  const [loadingProds, setLoadingProds] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadPrecios() {
      setLoadingProds(true);
      let query = supabase
        .from('productos')
        .select('id, sku, nombre, precio_usd, stock')
        .eq('activo', true)
        .order('nombre')
        .limit(40);
      if (search.trim()) {
        const term = search.trim();
        query = query.or(`nombre.ilike.%${term}%,sku.ilike.%${term}%`);
      }
      const { data } = await query;
      if (active) {
        setProductos(data || []);
        setLoadingProds(false);
      }
    }
    const timer = setTimeout(loadPrecios, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search]);

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">Panel de Ventas</h1>
          <p className="page__subtitle">
            ¡Hola, {profile?.nombre_completo}! — {formatFecha(new Date(), true)}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onRefresh}
            style={{ minHeight: '44px' }}
          >
            <HiOutlineArrowPath /> Actualizar
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => navigate('/pos')}
            style={{ minHeight: '44px' }}
          >
            <HiOutlineShoppingCart /> Ir a Facturar (POS)
          </button>
        </div>
      </div>

      <AsistenciaWidget />

      {/* KPIs permitidos para vendedor: solo ventas de hoy + tasa BCV */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '0.9rem',
        }}
      >
        <div
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            borderRadius: '12px',
            padding: '1.1rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.85rem',
          }}
        >
          <div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
              Mis Ventas de Hoy
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, lineHeight: 1.2, marginTop: '0.2rem' }}>
              {formatUSD(stats.ventasHoy)}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              {tasaValor > 0 ? formatBs(stats.ventasHoy * tasaValor) : 'Sin tasa'} · {stats.facturasHoy}{' '}
              {stats.facturasHoy === 1 ? 'factura' : 'facturas'}
            </div>
          </div>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'rgba(59, 130, 246, 0.14)',
              color: '#60A5FA',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.5rem',
              flexShrink: 0,
            }}
          >
            <HiOutlineBanknotes />
          </div>
        </div>

        <div
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            borderRadius: '12px',
            padding: '1.1rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.85rem',
          }}
        >
          <div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
              Tasa BCV del Día
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, lineHeight: 1.2, marginTop: '0.2rem', color: '#10B981' }}>
              {tasaValor > 0 ? formatTasa(tasaValor) : 'Sin registrar'}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              Solo lectura
            </div>
          </div>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'rgba(16, 185, 129, 0.14)',
              color: '#10B981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.5rem',
              flexShrink: 0,
            }}
          >
            <HiOutlineCurrencyDollar />
          </div>
        </div>
      </div>

      {/* Consulta rápida de precios y stock */}
      <div className="card" style={{ marginTop: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
          <h3 className="card__title" style={{ margin: 0 }}>Consulta de Precios y Stock</h3>
          <div className="search-box" style={{ flex: '1 1 240px', maxWidth: '400px' }}>
            <HiOutlineMagnifyingGlass className="search-box__icon" />
            <input
              type="text"
              placeholder="Buscar producto por nombre o SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ minHeight: '44px', fontSize: '16px' }}
            />
          </div>
        </div>

        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Producto</th>
                <th>Precio USD</th>
                <th>Precio Bs</th>
                <th>Stock</th>
              </tr>
            </thead>
            <tbody>
              {productos.map((p) => (
                <tr key={p.id}>
                  <td><code>{p.sku}</code></td>
                  <td><strong>{p.nombre}</strong></td>
                  <td>{formatUSD(p.precio_usd)}</td>
                  <td>{tasaValor > 0 ? formatBs(Number(p.precio_usd) * tasaValor) : '—'}</td>
                  <td>
                    <span className={`badge ${Number(p.stock) <= 0 ? 'badge--danger' : 'badge--success'}`}>
                      {p.stock}
                    </span>
                  </td>
                </tr>
              ))}
              {productos.length === 0 && (
                <tr>
                  <td colSpan="5" className="table__empty">
                    {loadingProds ? 'Buscando productos...' : 'No se encontraron productos'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
