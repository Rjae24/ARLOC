import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { getWhatsAppUrl, getPhoneCallUrl } from '../utils/formatters';
import { parseProveedorProductos, getDireccionLimpia, encodeProveedorDireccion } from '../utils/proveedorMetaUtils';
import toast from 'react-hot-toast';
import Pagination from '../components/common/Pagination';
import ConfirmModal from '../components/common/ConfirmModal';
import SelectorProductosProveedor from '../components/proveedores/SelectorProductosProveedor';
import { HiOutlinePlus, HiOutlinePencilSquare, HiOutlineMagnifyingGlass, HiOutlineTrash, HiOutlineShoppingCart } from 'react-icons/hi2';
import { FaWhatsapp, FaPhone } from 'react-icons/fa';

export default function Proveedores() {
  const navigate = useNavigate();
  const [proveedores, setProveedores] = useState([]);
  const [productosDisponibles, setProductosDisponibles] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({
    nombre: '', rif: '', telefono: '', email: '', direccion: '', contacto_nombre: '', activo: true, productos_ids: [],
  });
  const [provToDelete, setProvToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    const [provRes, prodRes, catRes] = await Promise.all([
      supabase.from('proveedores').select('*').order('nombre'),
      supabase.from('productos').select('id, nombre, sku, precio_usd, categoria_id, categorias(nombre)').eq('activo', true).order('nombre'),
      supabase.from('categorias').select('id, nombre').order('nombre'),
    ]);

    const proveedoresProcesados = (provRes.data || []).map((p) => ({
      ...p,
      productos_ids: parseProveedorProductos(p),
      direccionLimpia: getDireccionLimpia(p.direccion),
    }));

    setProveedores(proveedoresProcesados);
    setProductosDisponibles(prodRes.data || []);
    setCategorias(catRes.data || []);
    setLoading(false);
  }

  const productosMap = useMemo(() => {
    const map = new Map();
    productosDisponibles.forEach((p) => map.set(p.id, p));
    return map;
  }, [productosDisponibles]);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const direccionConMeta = encodeProveedorDireccion(form.direccion, form.productos_ids);
      const payload = {
        nombre: form.nombre.trim(),
        rif: form.rif.trim().toUpperCase(),
        telefono: form.telefono?.trim() || null,
        email: form.email?.trim() || null,
        direccion: direccionConMeta || null,
        contacto_nombre: form.contacto_nombre?.trim() || null,
        productos_ids: form.productos_ids || [],
        activo: Boolean(form.activo),
      };

      if (editando) {
        const { error } = await supabase.from('proveedores').update(payload).eq('id', editando.id);
        if (error) throw error;
        toast.success('Proveedor actualizado');
      } else {
        const { error } = await supabase.from('proveedores').insert(payload);
        if (error) throw error;
        toast.success('Proveedor creado');
      }
      setShowModal(false);
      setEditando(null);
      resetForm();
      loadData();
    } catch (error) {
      toast.error(error.message);
    }
  }

  async function handleConfirmDeleteProveedor() {
    if (!provToDelete) return;
    setDeleting(true);
    try {
      await supabase.from('ordenes_compra').update({ proveedor_id: null }).eq('proveedor_id', provToDelete.id);
      const { error } = await supabase.from('proveedores').delete().eq('id', provToDelete.id);
      if (error) throw error;
      toast.success(`Proveedor "${provToDelete.nombre}" eliminado`);
      setProvToDelete(null);
      loadData();
    } catch (err) {
      toast.error(err.message || 'Error al eliminar proveedor');
    } finally {
      setDeleting(false);
    }
  }

  function editarProveedor(p) {
    setEditando(p);
    setForm({
      nombre: p.nombre,
      rif: p.rif,
      telefono: p.telefono || '',
      email: p.email || '',
      direccion: p.direccionLimpia || getDireccionLimpia(p.direccion) || '',
      contacto_nombre: p.contacto_nombre || '',
      activo: p.activo,
      productos_ids: p.productos_ids || parseProveedorProductos(p) || [],
    });
    setShowModal(true);
  }

  function resetForm() {
    setForm({
      nombre: '', rif: '', telefono: '', email: '', direccion: '', contacto_nombre: '', activo: true, productos_ids: [],
    });
  }

  const filtrados = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return proveedores;
    return proveedores.filter((p) => {
      if (p.nombre.toLowerCase().includes(q) || p.rif?.toLowerCase().includes(q)) {
        return true;
      }
      return (p.productos_ids || []).some((id) => {
        const prod = productosMap.get(id);
        return prod && (prod.nombre?.toLowerCase().includes(q) || prod.sku?.toLowerCase().includes(q));
      });
    });
  }, [proveedores, search, productosMap]);

  const pageSize = 20;
  const paginados = filtrados.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  if (loading) return <div className="page-loading"><div className="loading-spinner" /><p>Cargando proveedores...</p></div>;

  return (
    <div className="page">
      <div className="page__header">
        <h1 className="page__title">Proveedores</h1>
        <button
          className="btn btn--primary"
          onClick={() => {
            resetForm();
            setEditando(null);
            setShowModal(true);
          }}
          style={{ minHeight: '44px' }}
        >
          <HiOutlinePlus /> Nuevo Proveedor
        </button>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <HiOutlineMagnifyingGlass className="search-box__icon" />
          <input
            placeholder="Buscar por proveedor, RIF o producto que vende..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ fontSize: '16px' }}
          />
        </div>
      </div>

      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>RIF</th>
                <th>Teléfono</th>
                <th>Productos que Vende</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {paginados.map((p) => {
                const prodsProv = (p.productos_ids || [])
                  .map((id) => productosMap.get(id))
                  .filter(Boolean);
                const visibles = prodsProv.slice(0, 3);
                const restantes = prodsProv.length - visibles.length;

                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.nombre}</div>
                      {p.contacto_nombre && (
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                          Contacto: {p.contacto_nombre}
                        </div>
                      )}
                    </td>
                    <td><code>{p.rif}</code></td>
                    <td>
                      {p.telefono ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span>{p.telefono}</span>
                          <a
                            href={getWhatsAppUrl(p.telefono)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn--ghost btn--xs"
                            style={{ color: '#25D366', padding: '2px 5px', fontSize: '0.9rem' }}
                            title="Enviar WhatsApp"
                          >
                            <FaWhatsapp />
                          </a>
                          <a
                            href={getPhoneCallUrl(p.telefono)}
                            className="btn btn--ghost btn--xs"
                            style={{ color: '#3B82F6', padding: '2px 5px', fontSize: '0.75rem' }}
                            title="Llamar"
                          >
                            <FaPhone />
                          </a>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      {prodsProv.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', maxWidth: '280px' }}>
                          {visibles.map((prod) => (
                            <span
                              key={prod.id}
                              className="badge badge--ghost"
                              style={{ fontSize: '0.72rem' }}
                            >
                              {prod.nombre}
                            </span>
                          ))}
                          {restantes > 0 && (
                            <button
                              type="button"
                              className="badge badge--success"
                              onClick={() => editarProveedor(p)}
                              style={{ border: 'none', cursor: 'pointer', fontSize: '0.72rem' }}
                              title="Ver todos los productos asignados"
                            >
                              +{restantes} más
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn--ghost btn--xs"
                          onClick={() => editarProveedor(p)}
                          style={{ fontSize: '0.76rem', color: 'var(--primary)' }}
                        >
                          + Asignar productos
                        </button>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${p.activo ? 'badge--success' : 'badge--ghost'}`}>
                        {p.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                        <button
                          className="btn btn--ghost btn--xs"
                          onClick={() => navigate(`/ordenes-compra?proveedor=${p.id}`)}
                          title="Registrar compra a este proveedor"
                          style={{ minHeight: '36px', minWidth: '36px', color: 'var(--primary)' }}
                        >
                          <HiOutlineShoppingCart />
                        </button>
                        <button className="btn btn--ghost btn--xs" onClick={() => editarProveedor(p)} title="Editar" style={{ minHeight: '36px', minWidth: '36px' }}>
                          <HiOutlinePencilSquare />
                        </button>
                        <button className="btn btn--ghost btn--xs text-danger" onClick={() => setProvToDelete(p)} title="Eliminar Proveedor" style={{ minHeight: '36px', minWidth: '36px' }}>
                          <HiOutlineTrash />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtrados.length === 0 && (
                <tr>
                  <td colSpan="6" className="table__empty">No se encontraron proveedores</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={currentPage}
          totalItems={filtrados.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal modal--lg" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '680px' }}>
            <div className="modal__header">
              <h2>{editando ? 'Editar' : 'Nuevo'} Proveedor</h2>
              <button type="button" className="modal__close" onClick={() => setShowModal(false)} style={{ minWidth: '44px', minHeight: '44px' }}>
                &times;
              </button>
            </div>
            <form onSubmit={handleSubmit} className="modal__form">
              <div className="form-row">
                <div className="form-group">
                  <label>Nombre</label>
                  <input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required style={{ fontSize: '16px' }} />
                </div>
                <div className="form-group">
                  <label>RIF</label>
                  <input value={form.rif} onChange={(e) => setForm({ ...form, rif: e.target.value })} required style={{ fontSize: '16px' }} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Teléfono</label>
                  <input value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} style={{ fontSize: '16px' }} />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={{ fontSize: '16px' }} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Persona de Contacto</label>
                  <input
                    value={form.contacto_nombre}
                    onChange={(e) => setForm({ ...form, contacto_nombre: e.target.value })}
                    placeholder="Ej. Vendedor / Despachador"
                    style={{ fontSize: '16px' }}
                  />
                </div>
                <div className="form-group">
                  <label>Dirección</label>
                  <input value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} style={{ fontSize: '16px' }} />
                </div>
              </div>

              <SelectorProductosProveedor
                productos={productosDisponibles}
                categorias={categorias}
                selectedIds={form.productos_ids}
                onChange={(ids) => setForm((prev) => ({ ...prev, productos_ids: ids }))}
              />

              <div className="form-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} /> Proveedor activo
                </label>
              </div>
              <button type="submit" className="btn btn--primary btn--full" style={{ minHeight: '46px' }}>
                {editando ? 'Guardar Cambios' : 'Crear Proveedor'}
              </button>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!provToDelete}
        title={`¿Eliminar al proveedor "${provToDelete?.nombre}"?`}
        message="Las órdenes de compra históricas registradas con este proveedor se conservarán como registro de compras, desvinculando la referencia al proveedor."
        confirmText="Sí, Eliminar Proveedor"
        cancelText="Cancelar"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDeleteProveedor}
        onCancel={() => !deleting && setProvToDelete(null)}
      />
    </div>
  );
}
