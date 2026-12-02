import { useState, useMemo } from 'react';
import { formatUSD } from '../../utils/formatters';
import { HiOutlineMagnifyingGlass, HiOutlineXMark, HiOutlineCheck } from 'react-icons/hi2';

export default function SelectorProductosProveedor({
  productos = [],
  categorias = [],
  selectedIds = [],
  onChange,
}) {
  const [busqueda, setBusqueda] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState('');
  const [tab, setTab] = useState('todos'); // 'todos' | 'seleccionados'

  const productosSeleccionados = useMemo(() => {
    const map = new Map(productos.map((p) => [p.id, p]));
    return selectedIds.map((id) => map.get(id)).filter(Boolean);
  }, [productos, selectedIds]);

  const productosFiltrados = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return productos.filter((p) => {
      if (tab === 'seleccionados' && !selectedIds.includes(p.id)) return false;
      if (categoriaFiltro && p.categoria_id !== categoriaFiltro) return false;
      if (!q) return true;
      return (
        p.nombre?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.categorias?.nombre?.toLowerCase().includes(q)
      );
    });
  }, [productos, selectedIds, busqueda, categoriaFiltro, tab]);

  function toggleProducto(prodId) {
    if (selectedIds.includes(prodId)) {
      onChange(selectedIds.filter((id) => id !== prodId));
    } else {
      onChange([...selectedIds, prodId]);
    }
  }

  function seleccionarVisibles() {
    const nextSet = new Set(selectedIds);
    productosFiltrados.forEach((p) => nextSet.add(p.id));
    onChange(Array.from(nextSet));
  }

  return (
    <div
      style={{
        marginTop: '0.5rem',
        marginBottom: '1rem',
        background: 'var(--bg-elevated)',
        padding: '0.85rem',
        borderRadius: '10px',
        border: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.65rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
        <label style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
          📦 Productos que vende este proveedor ({selectedIds.length})
        </label>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {productosFiltrados.length > 0 && (
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={seleccionarVisibles}
              style={{ minHeight: '36px', fontSize: '0.75rem', color: 'var(--primary)' }}
            >
              <HiOutlineCheck /> Marcar visibles ({productosFiltrados.length})
            </button>
          )}
          {selectedIds.length > 0 && (
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={() => onChange([])}
              style={{ minHeight: '36px', fontSize: '0.75rem', color: 'var(--danger, #EF4444)' }}
            >
              Limpiar todo
            </button>
          )}
        </div>
      </div>

      {/* Chips de productos seleccionados */}
      {productosSeleccionados.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.35rem',
            maxHeight: '88px',
            overflowY: 'auto',
            padding: '0.35rem',
            borderRadius: '8px',
            background: 'rgba(22, 163, 74, 0.06)',
            border: '1px solid rgba(22, 163, 74, 0.2)',
          }}
        >
          {productosSeleccionados.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => toggleProducto(p.id)}
              title={`Quitar ${p.nombre}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                padding: '0.25rem 0.55rem',
                minHeight: '32px',
                borderRadius: '999px',
                background: 'var(--primary)',
                color: '#fff',
                border: 'none',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span>{p.nombre}</span>
              <HiOutlineXMark style={{ fontSize: '0.85rem' }} />
            </button>
          ))}
        </div>
      )}

      {/* Filtros: pestañas + búsqueda + categoría */}
      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn btn--xs ${tab === 'todos' ? 'btn--primary' : 'btn--secondary'}`}
          onClick={() => setTab('todos')}
          style={{ minHeight: '40px' }}
        >
          Todos ({productos.length})
        </button>
        <button
          type="button"
          className={`btn btn--xs ${tab === 'seleccionados' ? 'btn--primary' : 'btn--secondary'}`}
          onClick={() => setTab('seleccionados')}
          style={{ minHeight: '40px' }}
        >
          Seleccionados ({selectedIds.length})
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.5rem' }}>
        <div className="search-box" style={{ margin: 0 }}>
          <HiOutlineMagnifyingGlass className="search-box__icon" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar producto o SKU..."
            style={{ fontSize: '16px', minHeight: '44px' }}
          />
        </div>

        <select
          value={categoriaFiltro}
          onChange={(e) => setCategoriaFiltro(e.target.value)}
          style={{ fontSize: '16px', minHeight: '44px' }}
        >
          <option value="">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
      </div>

      {/* Lista seleccionable */}
      <div
        style={{
          maxHeight: '210px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          paddingRight: '4px',
        }}
      >
        {productosFiltrados.length === 0 ? (
          <div style={{ padding: '1rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            {tab === 'seleccionados'
              ? 'Aún no has seleccionado productos para este proveedor.'
              : 'No se encontraron productos con ese filtro.'}
          </div>
        ) : (
          productosFiltrados.map((p) => {
            const checked = selectedIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggleProducto(p.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  padding: '0.45rem 0.6rem',
                  minHeight: '44px',
                  width: '100%',
                  textAlign: 'left',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  background: checked ? 'rgba(16, 185, 129, 0.12)' : 'transparent',
                  border: checked ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid var(--border)',
                  color: 'var(--text-primary)',
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  readOnly
                  tabIndex={-1}
                  style={{ width: '18px', height: '18px', cursor: 'pointer', pointerEvents: 'none', flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: checked ? 700 : 500,
                      fontSize: '0.85rem',
                      color: checked ? 'var(--primary)' : 'var(--text-primary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {p.nombre}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                    {p.sku}
                    {p.categorias?.nombre ? ` · ${p.categorias.nombre}` : ''}
                  </div>
                </div>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', flexShrink: 0 }}>
                  {formatUSD(p.precio_usd || 0)}
                </span>
              </button>
            );
          })
        )}
      </div>

      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted, var(--text-secondary))' }}>
        💡 Al seleccionar sus productos, las Órdenes de Compra filtrarán automáticamente el catálogo para este proveedor.
      </span>
    </div>
  );
}
