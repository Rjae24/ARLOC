import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatUSD, formatFecha } from '../utils/formatters';
import toast from 'react-hot-toast';
import Pagination from '../components/common/Pagination';
import ModalNuevaOrdenCompra from '../components/proveedores/ModalNuevaOrdenCompra';
import { parseProveedorProductos } from '../utils/proveedorMetaUtils';
import {
  HiOutlinePlus,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineEye,
  HiOutlineMagnifyingGlass,
} from 'react-icons/hi2';

const INITIAL_ITEM = {
  producto_id: '',
  cantidad: 1,
  precio_unitario_usd: '',
  nuevo_precio_venta_usd: '',
};

export default function OrdenesCompra() {
  const { profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [ordenes, setOrdenes] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [productos, setProductos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showDetalle, setShowDetalle] = useState(null);
  const [form, setForm] = useState({
    proveedor_id: '',
    notas: '',
    recibirInmediatamente: true,
    items: [{ ...INITIAL_ITEM }],
  });

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const provIdParam = searchParams.get('proveedor');
    if (provIdParam && proveedores.length > 0) {
      setForm({
        proveedor_id: provIdParam,
        notas: '',
        recibirInmediatamente: true,
        items: [{ ...INITIAL_ITEM }],
      });
      setShowModal(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, proveedores, setSearchParams]);

  async function loadData() {
    setLoading(true);
    const [ordRes, provRes, prodRes] = await Promise.all([
      supabase
        .from('ordenes_compra')
        .select('*, proveedores(nombre), usuarios!ordenes_compra_registrado_por_fkey(nombre_completo)')
        .order('created_at', { ascending: false }),
      supabase.from('proveedores').select('*').eq('activo', true).order('nombre'),
      supabase.from('productos').select('id, nombre, sku, stock, costo_usd, precio_usd').eq('activo', true).order('nombre'),
    ]);
    setOrdenes(ordRes.data || []);
    const provsConProds = (provRes.data || []).map((p) => ({
      ...p,
      productos_ids: parseProveedorProductos(p),
    }));
    setProveedores(provsConProds);
    setProductos(prodRes.data || []);
    setLoading(false);
  }

  const totalOrden = form.items.reduce(
    (sum, item) => sum + parseFloat(item.cantidad || 0) * parseFloat(item.precio_unitario_usd || 0),
    0
  );

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.proveedor_id) {
      toast.error('Seleccione un proveedor');
      return;
    }
    if (form.items.some((i) => !i.producto_id || i.precio_unitario_usd === '')) {
      toast.error('Complete producto y costo en todos los renglones');
      return;
    }

    setGuardando(true);
    try {
      const { data: numData } = await supabase.rpc('generar_numero_orden');
      const { data: orden, error } = await supabase
        .from('ordenes_compra')
        .insert({
          numero_orden: numData,
          proveedor_id: form.proveedor_id,
          registrado_por: profile.id,
          total_usd: totalOrden,
          notas: form.notas,
          estado: 'pendiente',
        })
        .select()
        .single();
      if (error) throw error;

      const detalles = form.items.map((item) => ({
        orden_id: orden.id,
        producto_id: item.producto_id,
        cantidad: parseInt(item.cantidad, 10),
        precio_unitario_usd: parseFloat(item.precio_unitario_usd),
        nuevo_precio_venta_usd:
          item.nuevo_precio_venta_usd !== '' && Number(item.nuevo_precio_venta_usd) > 0
            ? parseFloat(item.nuevo_precio_venta_usd)
            : null,
      }));
      const { error: detError } = await supabase.from('detalles_orden_compra').insert(detalles);
      if (detError) throw detError;

      if (form.recibirInmediatamente) {
        const { error: recErr } = await supabase
          .from('ordenes_compra')
          .update({ estado: 'recibida' })
          .eq('id', orden.id);
        if (recErr) throw recErr;
        toast.success(`Compra ${numData} recibida: stock y precios actualizados`);
      } else {
        toast.success(`Orden ${numData} guardada como pendiente`);
      }

      setShowModal(false);
      setForm({
        proveedor_id: '',
        notas: '',
        recibirInmediatamente: true,
        items: [{ ...INITIAL_ITEM }],
      });
      loadData();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarEstado(id, estado) {
    const msg =
      estado === 'recibida'
        ? '¿Marcar como recibida? Esto sumará el stock, actualizará costos/precios y registrará en Kárdex.'
        : '¿Cancelar esta orden?';
    if (!confirm(msg)) return;
    try {
      const { error } = await supabase.from('ordenes_compra').update({ estado }).eq('id', id);
      if (error) throw error;
      toast.success(`Orden ${estado}`);
      loadData();
    } catch (error) {
      toast.error(error.message);
    }
  }

  async function verDetalle(orden) {
    const { data } = await supabase
      .from('detalles_orden_compra')
      .select('*, productos(nombre, sku)')
      .eq('orden_id', orden.id);
    setShowDetalle({ ...orden, detalles: data || [] });
  }

  const proveedorActual = proveedores.find((p) => p.id === form.proveedor_id);
  const productosFiltrados = (() => {
    if (!proveedorActual) return productos;
    const prodsAsociados = proveedorActual.productos_ids || proveedorActual.metadata?.productos_ids;
    if (Array.isArray(prodsAsociados) && prodsAsociados.length > 0) {
      return productos.filter((p) => prodsAsociados.includes(p.id));
    }
    return productos;
  })();

  const ordenesFiltradas = useMemo(() => {
    const q = search.toLowerCase().trim();
    return ordenes.filter((o) => {
      const matchText =
        !q ||
        o.numero_orden?.toLowerCase().includes(q) ||
        o.proveedores?.nombre?.toLowerCase().includes(q);
      const matchEstado = !filtroEstado || o.estado === filtroEstado;
      return matchText && matchEstado;
    });
  }, [ordenes, search, filtroEstado]);

  const pageSize = 20;
  const ordenesPaginadas = ordenesFiltradas.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  if (loading) {
    return (
      <div className="page-loading">
        <div className="loading-spinner" />
        <p>Cargando órdenes...</p>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page__header">
        <h1 className="page__title">Órdenes de Compra</h1>
        <button
          className="btn btn--primary"
          onClick={() => {
            setForm({
              proveedor_id: '',
              notas: '',
              recibirInmediatamente: true,
              items: [{ ...INITIAL_ITEM }],
            });
            setShowModal(true);
          }}
          style={{ minHeight: '44px' }}
        >
          <HiOutlinePlus /> Nueva Compra
        </button>
      </div>

      <div className="filters-bar" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div className="search-box" style={{ flex: 1, minWidth: '220px' }}>
          <HiOutlineMagnifyingGlass className="search-box__icon" />
          <input
            placeholder="Buscar por N° de orden o proveedor..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            style={{ fontSize: '16px' }}
          />
        </div>
        <select
          value={filtroEstado}
          onChange={(e) => {
            setFiltroEstado(e.target.value);
            setCurrentPage(1);
          }}
          style={{ minWidth: '170px', fontSize: '16px' }}
        >
          <option value="">Todos los estados</option>
          <option value="pendiente">Pendientes</option>
          <option value="recibida">Recibidas</option>
          <option value="cancelada">Canceladas</option>
        </select>
      </div>

      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>N° Orden</th>
                <th>Proveedor</th>
                <th>Total USD</th>
                <th>Estado</th>
                <th>Fecha</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {ordenesPaginadas.map((o) => (
                <tr key={o.id}>
                  <td><code>{o.numero_orden}</code></td>
                  <td>{o.proveedores?.nombre || '—'}</td>
                  <td>{formatUSD(o.total_usd)}</td>
                  <td>
                    <span className={`badge badge--${o.estado === 'recibida' ? 'success' : o.estado === 'cancelada' ? 'danger' : 'warning'}`}>
                      {o.estado.charAt(0).toUpperCase() + o.estado.slice(1)}
                    </span>
                  </td>
                  <td>{formatFecha(o.fecha_orden)}</td>
                  <td>
                    <div className="table__actions">
                      <button className="btn btn--ghost btn--xs" onClick={() => verDetalle(o)} title="Ver detalle" style={{ minHeight: '36px', minWidth: '36px' }}>
                        <HiOutlineEye />
                      </button>
                      {o.estado === 'pendiente' && (
                        <>
                          <button className="btn btn--ghost btn--xs text-success" onClick={() => cambiarEstado(o.id, 'recibida')} title="Marcar recibida" style={{ minHeight: '36px', minWidth: '36px' }}>
                            <HiOutlineCheckCircle />
                          </button>
                          <button className="btn btn--ghost btn--xs text-danger" onClick={() => cambiarEstado(o.id, 'cancelada')} title="Cancelar" style={{ minHeight: '36px', minWidth: '36px' }}>
                            <HiOutlineXCircle />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {ordenesFiltradas.length === 0 && (
                <tr>
                  <td colSpan="6" className="table__empty">No hay órdenes de compra</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={currentPage}
          totalItems={ordenesFiltradas.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </div>

      {showDetalle && (
        <div className="modal-overlay" onClick={() => setShowDetalle(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal__header"><h2>Orden {showDetalle.numero_orden}</h2></div>
            <div className="modal__form">
              <p><strong>Proveedor:</strong> {showDetalle.proveedores?.nombre || '—'}</p>
              <p><strong>Estado:</strong> {showDetalle.estado}</p>
              <p><strong>Notas:</strong> {showDetalle.notas || '—'}</p>
              <table className="table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cantidad</th>
                    <th>Costo</th>
                    <th>P. Venta</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {showDetalle.detalles.map((d) => (
                    <tr key={d.id}>
                      <td>{d.productos?.nombre}</td>
                      <td>{d.cantidad}</td>
                      <td>{formatUSD(d.precio_unitario_usd)}</td>
                      <td>{d.nuevo_precio_venta_usd ? formatUSD(d.nuevo_precio_venta_usd) : '—'}</td>
                      <td>{formatUSD(d.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="pos-totals__row pos-totals__row--total" style={{ marginTop: '1rem' }}>
                <span>Total:</span><span>{formatUSD(showDetalle.total_usd)}</span>
              </div>
              <button className="btn btn--ghost btn--full" onClick={() => setShowDetalle(null)} style={{ marginTop: '1rem', minHeight: '44px' }}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      <ModalNuevaOrdenCompra
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSubmit={handleSubmit}
        form={form}
        setForm={setForm}
        proveedores={proveedores}
        productos={productos}
        productosFiltrados={productosFiltrados}
        proveedorActual={proveedorActual}
        totalOrden={totalOrden}
        guardando={guardando}
      />
    </div>
  );
}
