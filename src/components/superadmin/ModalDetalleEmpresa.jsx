import { formatFecha } from '../../utils/formatters';
import { HiOutlineUsers, HiOutlineCube, HiOutlineBuildingOffice2 } from 'react-icons/hi2';

export default function ModalDetalleEmpresa({ empresa, usuarios = [], productCount = 0, onClose }) {
  if (!empresa) return null;

  const usuariosEmpresa = usuarios.filter((u) => u.empresa_id === empresa.id && !u.es_superadmin);
  const activos = usuariosEmpresa.filter((u) => u.activo).length;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px', width: '94%' }}>
        <div className="modal__header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.15rem' }}>
            <HiOutlineBuildingOffice2 style={{ color: 'var(--primary)' }} /> {empresa.nombre}
          </h2>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Cerrar">×</button>
        </div>

        <div className="modal__body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
            <div style={{ background: 'var(--bg-elevated)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Plan Actual</div>
              <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>{empresa.planes?.nombre || empresa.plan_id}</div>
            </div>
            <div style={{ background: 'var(--bg-elevated)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <HiOutlineUsers /> Usuarios Activos
              </div>
              <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>
                {activos} / {empresa.planes?.max_usuarios ?? '—'}
              </div>
            </div>
            <div style={{ background: 'var(--bg-elevated)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <HiOutlineCube /> Productos
              </div>
              <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>
                {productCount}{empresa.planes?.max_productos ? ` / ${empresa.planes.max_productos}` : ''}
              </div>
            </div>
          </div>

          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
            <span><strong>RIF:</strong> {empresa.rif || 'Sin registrar'}</span>
            <span><strong>Slug:</strong> <code>{empresa.slug}</code></span>
            <span><strong>Vence:</strong> {empresa.es_beta_publica ? 'Sin vencimiento' : empresa.fecha_vencimiento}</span>
          </div>

          <div>
            <h3 style={{ fontSize: '0.95rem', marginBottom: '0.5rem' }}>
              Usuarios de esta empresa ({usuariosEmpresa.length})
            </h3>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Correo</th>
                    <th>Rol</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {usuariosEmpresa.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.nombre_completo}</strong>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {u.created_at ? formatFecha(u.created_at) : ''}
                        </div>
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>{u.email}</td>
                      <td>
                        <span className={`badge badge--${u.rol === 'admin' ? 'primary' : u.rol === 'encargado' ? 'warning' : 'info'}`}>
                          {u.rol === 'admin' ? 'Dueño' : u.rol === 'encargado' ? 'Encargado' : 'Vendedor'}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${u.activo ? 'badge--success' : 'badge--danger'}`}>
                          {u.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {usuariosEmpresa.length === 0 && (
                    <tr>
                      <td colSpan="4" className="table__empty">Sin usuarios registrados</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <button type="button" className="btn btn--secondary btn--full" style={{ minHeight: '44px' }} onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
