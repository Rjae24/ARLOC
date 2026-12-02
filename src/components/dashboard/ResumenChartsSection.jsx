import { useNavigate } from 'react-router-dom';
import { formatUSD } from '../../utils/formatters';
import { HiOutlineArrowRight } from 'react-icons/hi2';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell,
} from 'recharts';

const COLORS = ['#16A34A', '#22C55E', '#4ADE80', '#86EFAC', '#A7F3D0'];

export function TopProductosChart({ topProductos = [], isAdmin = false, onNavigateAnalisis }) {
  return (
    <div className="card dashboard-grid__side">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
        <h3 className="card__title" style={{ margin: 0 }}>Top 5 Productos (30d)</h3>
        {isAdmin && onNavigateAnalisis && (
          <button
            type="button"
            className="btn btn--ghost btn--xs"
            onClick={onNavigateAnalisis}
            style={{ minHeight: '36px' }}
          >
            Análisis <HiOutlineArrowRight />
          </button>
        )}
      </div>
      {topProductos.length > 0 ? (
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={topProductos} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis type="number" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} />
            <YAxis type="category" dataKey="nombre" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} width={100} />
            <Tooltip
              contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px' }}
              labelStyle={{ color: 'var(--text-primary)' }}
            />
            <Bar dataKey="cantidad" radius={[0, 4, 4, 0]}>
              {topProductos.map((_, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <p className="card__empty">Sin datos de productos</p>
      )}
    </div>
  );
}

export default function ResumenChartsSection({
  ventasDiarias = [],
  topProductos = [],
  vendedoresStats = [],
  isAdmin = false,
}) {
  const navigate = useNavigate();

  return (
    <>
      <div className="dashboard-grid">
        <div className="card dashboard-grid__chart">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <h3 className="card__title" style={{ margin: 0 }}>Ventas Últimos 30 Días</h3>
            {isAdmin && (
              <button
                type="button"
                className="btn btn--ghost btn--xs"
                onClick={() => navigate('/reportes')}
                style={{ minHeight: '36px' }}
              >
                Ver Reportes <HiOutlineArrowRight />
              </button>
            )}
          </div>
          {ventasDiarias.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={ventasDiarias}>
                <defs>
                  <linearGradient id="colorVentas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="dia" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} />
                <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px' }}
                  labelStyle={{ color: 'var(--text-primary)' }}
                  formatter={(value) => [`$${Number(value).toFixed(2)}`, 'Ventas']}
                />
                <Area type="monotone" dataKey="total" stroke="#22C55E" fill="url(#colorVentas)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p className="card__empty">Sin datos de ventas</p>
          )}
        </div>

        {isAdmin && (
          <TopProductosChart
            topProductos={topProductos}
            isAdmin={isAdmin}
            onNavigateAnalisis={() => navigate('/inventario/reportes')}
          />
        )}
      </div>

      {isAdmin && vendedoresStats.length > 0 && (
        <div className="card">
          <h3 className="card__title">Rendimiento por Vendedor (Mes)</h3>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Vendedor</th>
                  <th>Facturas</th>
                  <th>Total Ventas</th>
                </tr>
              </thead>
              <tbody>
                {vendedoresStats.map((v, i) => (
                  <tr key={i}>
                    <td>{v.nombre}</td>
                    <td>{v.facturas}</td>
                    <td className="text-success">{formatUSD(v.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
