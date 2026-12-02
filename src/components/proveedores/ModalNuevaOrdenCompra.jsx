import { formatUSD } from '../../utils/formatters';
import SearchableProductSelect from '../common/SearchableProductSelect';
import { HiOutlinePlus, HiOutlineTrash, HiOutlineXMark } from 'react-icons/hi2';

export default function ModalNuevaOrdenCompra({
  isOpen,
  onClose,
  onSubmit,
  form,
  setForm,
  proveedores = [],
  productos = [],
  productosFiltrados = [],
  proveedorActual = null,
  totalOrden = 0,
  guardando = false,
}) {
  if (!isOpen) return null;

  function addItem() {
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { producto_id: '', cantidad: 1, precio_unitario_usd: '', nuevo_precio_venta_usd: '' },
      ],
    }));
  }

  function removeItem(index) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  }

  function handleSelectProducto(index, selectedId) {
    const prod = productos.find((p) => p.id === selectedId);
    setForm((prev) => {
      const items = [...prev.items];
      const costoActual = prod && Number(prod.costo_usd || 0) > 0 ? Number(prod.costo_usd).toFixed(2) : '';
      const precioVentaActual = prod && Number(prod.precio_usd || 0) > 0 ? Number(prod.precio_usd).toFixed(2) : '';
      items[index] = {
        ...items[index],
        producto_id: selectedId,
        precio_unitario_usd: costoActual,
        nuevo_precio_venta_usd: precioVentaActual,
      };
      return { ...prev, items };
    });
  }

  function updateItem(index, field, value) {
    setForm((prev) => {
      const items = [...prev.items];
      items[index] = { ...items[index], [field]: value };
      return { ...prev, items };
    });
  }

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 350 }}>
      <div className="modal modal--lg" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '780px' }}>
        <div className="modal__header">
          <h2>Nueva Compra / Entrada de Mercancía</h2>
          <button type="button" className="modal__close" onClick={onClose} style={{ minWidth: '44px', minHeight: '44px' }}>
            <HiOutlineXMark />
          </button>
        </div>

        <form onSubmit={onSubmit} className="modal__form">
          <div className="form-row">
            <div className="form-group">
              <label>Proveedor</label>
              <select
                value={form.proveedor_id}
                onChange={(e) => setForm((prev) => ({ ...prev, proveedor_id: e.target.value }))}
                required
                style={{ fontSize: '16px', minHeight: '44px' }}
              >
                <option value="">Seleccionar proveedor...</option>
                {proveedores.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} — {p.rif}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Notas / N° Factura Proveedor</label>
              <input
                value={form.notas}
                onChange={(e) => setForm((prev) => ({ ...prev, notas: e.target.value }))}
                placeholder="Ej. Factura #8812 o notas..."
                style={{ fontSize: '16px', minHeight: '44px' }}
              />
            </div>
          </div>

          <h4 style={{ margin: '0.25rem 0 0.5rem 0' }}>Productos de la Compra</h4>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxHeight: '46vh', overflowY: 'auto', paddingRight: '4px' }}>
            {form.items.map((item, index) => {
              const prod = productos.find((p) => p.id === item.producto_id);
              const costoAnterior = Number(prod?.costo_usd || 0);
              const precioVentaActual = Number(prod?.precio_usd || 0);
              const costoNuevo = parseFloat(item.precio_unitario_usd || 0);
              const precioVentaNuevo = parseFloat(item.nuevo_precio_venta_usd || 0);

              const cambioCosto = prod && costoNuevo > 0 && costoAnterior > 0 && Math.abs(costoNuevo - costoAnterior) >= 0.01;
              const diffPct = costoAnterior > 0 ? ((costoNuevo - costoAnterior) / costoAnterior) * 100 : 0;
              const gananciaUnd = precioVentaNuevo - costoNuevo;

              return (
                <div
                  key={index}
                  style={{
                    padding: '0.85rem',
                    borderRadius: '10px',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem',
                  }}
                >
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                    <div className="form-group" style={{ flex: '2 1 240px', marginBottom: 0 }}>
                      <label>Producto</label>
                      <SearchableProductSelect
                        productos={productosFiltrados}
                        value={item.producto_id}
                        onChange={(selectedId) => handleSelectProducto(index, selectedId)}
                        placeholder={proveedorActual ? 'Productos de este proveedor...' : 'Buscar nombre o SKU...'}
                      />
                    </div>
                    <div className="form-group" style={{ flex: '0 1 100px', marginBottom: 0 }}>
                      <label>Cantidad</label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={item.cantidad}
                        onChange={(e) => updateItem(index, 'cantidad', e.target.value)}
                        required
                        style={{ fontSize: '16px', minHeight: '44px' }}
                      />
                    </div>
                    <div className="form-group" style={{ flex: '1 1 130px', marginBottom: 0 }}>
                      <label>Costo Compra ($)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.precio_unitario_usd}
                        onChange={(e) => updateItem(index, 'precio_unitario_usd', e.target.value)}
                        placeholder="0.00"
                        required
                        style={{ fontSize: '16px', minHeight: '44px' }}
                      />
                    </div>
                    {form.items.length > 1 && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--xs text-danger"
                        onClick={() => removeItem(index)}
                        style={{ minHeight: '44px', minWidth: '44px' }}
                        title="Quitar renglón"
                      >
                        <HiOutlineTrash />
                      </button>
                    )}
                  </div>

                  {prod && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <span>Stock actual: <strong>{prod.stock}</strong></span>
                        <span>Último costo: <strong>{formatUSD(costoAnterior)}</strong></span>
                        <span>Precio venta actual en Caja: <strong>{formatUSD(precioVentaActual)}</strong></span>
                      </div>

                      {cambioCosto && (
                        <div
                          style={{
                            padding: '0.45rem 0.65rem',
                            borderRadius: '6px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            background: diffPct > 0 ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.12)',
                            color: diffPct > 0 ? '#F59E0B' : '#10B981',
                            border: `1px solid ${diffPct > 0 ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.3)'}`,
                          }}
                        >
                          {diffPct > 0
                            ? `⚠️ Costo subió de ${formatUSD(costoAnterior)} a ${formatUSD(costoNuevo)} (+${diffPct.toFixed(1)}%). Ajusta el Precio de Venta para proteger tu margen.`
                            : `📉 Costo bajó de ${formatUSD(costoAnterior)} a ${formatUSD(costoNuevo)} (${diffPct.toFixed(1)}%). Puedes mantener tu precio o bajarlo.`}
                        </div>
                      )}

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'flex-end',
                          justifyContent: 'space-between',
                          gap: '0.6rem',
                          flexWrap: 'wrap',
                          paddingTop: '0.25rem',
                          borderTop: '1px dashed var(--border)',
                        }}
                      >
                        <div className="form-group" style={{ marginBottom: 0, flex: '1 1 180px' }}>
                          <label style={{ fontSize: '0.76rem', color: 'var(--primary)', fontWeight: 700 }}>
                            Precio de Venta en Caja (USD)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.nuevo_precio_venta_usd}
                            onChange={(e) => updateItem(index, 'nuevo_precio_venta_usd', e.target.value)}
                            placeholder={precioVentaActual.toFixed(2)}
                            style={{ fontSize: '16px', minHeight: '42px' }}
                          />
                        </div>

                        <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', alignItems: 'center' }}>
                          {costoNuevo > 0 &&
                            [20, 30, 40].map((pct) => (
                              <button
                                key={pct}
                                type="button"
                                className="btn btn--ghost btn--xs"
                                onClick={() =>
                                  updateItem(
                                    index,
                                    'nuevo_precio_venta_usd',
                                    (costoNuevo * (1 + pct / 100)).toFixed(2)
                                  )
                                }
                                style={{ minHeight: '36px', fontSize: '0.75rem' }}
                              >
                                +{pct}%
                              </button>
                            ))}
                          <button
                            type="button"
                            className="btn btn--ghost btn--xs"
                            onClick={() => updateItem(index, 'nuevo_precio_venta_usd', precioVentaActual.toFixed(2))}
                            style={{ minHeight: '36px', fontSize: '0.75rem' }}
                          >
                            Mantener ({formatUSD(precioVentaActual)})
                          </button>
                        </div>

                        {costoNuevo > 0 && precioVentaNuevo > 0 && (
                          <div
                            style={{
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              color: gananciaUnd > 0 ? '#10B981' : '#EF4444',
                            }}
                          >
                            Ganancia: {formatUSD(gananciaUnd)} / und
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <button type="button" className="btn btn--ghost btn--sm" onClick={addItem} style={{ minHeight: '42px', alignSelf: 'flex-start' }}>
            <HiOutlinePlus /> Agregar otro producto
          </button>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              padding: '0.7rem 0.85rem',
              borderRadius: '8px',
              background: 'rgba(22, 163, 74, 0.08)',
              border: '1px solid rgba(22, 163, 74, 0.25)',
              cursor: 'pointer',
              fontSize: '0.85rem',
              fontWeight: 600,
            }}
          >
            <input
              type="checkbox"
              checked={form.recibirInmediatamente}
              onChange={(e) => setForm((prev) => ({ ...prev, recibirInmediatamente: e.target.checked }))}
              style={{ width: '18px', height: '18px', cursor: 'pointer' }}
            />
            <span>📦 La mercancía ya llegó: Recibir ahora (sumar stock y actualizar precios de venta inmediatamente)</span>
          </label>

          <div className="pos-totals__row pos-totals__row--total">
            <span>Total Compra:</span>
            <span>{formatUSD(totalOrden)}</span>
          </div>

          <button type="submit" className="btn btn--primary btn--full" disabled={guardando} style={{ minHeight: '48px', fontSize: '1rem', fontWeight: 700 }}>
            {guardando
              ? 'Procesando...'
              : form.recibirInmediatamente
              ? 'Registrar y Recibir Mercancía'
              : 'Guardar como Orden Pendiente'}
          </button>
        </form>
      </div>
    </div>
  );
}
