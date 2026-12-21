import { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { formatFecha } from '../utils/formatters';
import {
  fetchAsistencias,
  formatDuracionMinutos,
  getMinutosTranscurridos,
  exportarAsistenciasExcel,
} from '../services/asistenciaService';
import Pagination from '../components/common/Pagination';
import {
  HiOutlineClock,
  HiOutlineArrowPath,
  HiOutlineArrowDownTray,
  HiOutlineUsers,
} from 'react-icons/hi2';

function toDateInput(d) {
  return d.toISOString().slice(0, 10);
}

export default function Asistencia() {
  const hoy = new Date();
  const hace15 = new Date();
  hace15.setDate(hoy.getDate() - 14);

  const [desde, setDesde] = useState(toDateInput(hace15));
  const [hasta, setHasta] = useState(toDateInput(hoy));
  const [usuarioFiltro, setUsuarioFiltro] = useState('');
  const [empleados, setEmpleados] = useState([]);
  const [asistencias, setAsistencias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);

  const loadEmpleados = useCallback(async () => {
    const { data } = await supabase
      .from('usuarios')
      .select('id, nombre_completo, rol, activo')
      .in('rol', ['vendedor', 'encargado', 'admin'])
      .order('nombre_completo');
    setEmpleados(data || []);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const desdeISO = `${desde}T00:00:00`;
      const hastaISO = `${hasta}T23:59:59`;
      const data = await fetchAsistencias({
        desdeISO,
        hastaISO,
        usuarioId: usuarioFiltro,
      });
      setAsistencias(data);
      setCurrentPage(1);
    } catch (err) {
      toast.error(err.message || 'Error cargando asistencias');
    } finally {
      setLoading(false);
    }
  }, [desde, hasta, usuarioFiltro]);

  useEffect(() => {
    loadEmpleados();
  }, [loadEmpleados]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function aplicarRango(dias) {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - dias);
    setDesde(toDateInput(start));
    setHasta(toDateInput(end));
  }

  function aplicarMesActual() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    setDesde(toDateInput(start));
    setHasta(toDateInput(now));
  }

  const resumenEmpleados = useMemo(() => {
    const map = {};
    asistencias.forEach((a) => {
      const uid = a.usuario_id;
      if (!map[uid]) {
        map[uid] = {
          usuarioId: uid,
          nombre: a.usuarios?.nombre_completo || 'Usuario',
          rol: a.usuarios?.rol || '',
          turnos: 0,
          minutosTotales: 0,
          enCurso: false,
        };
      }
      map[uid].turnos += 1;
      if (a.hora_salida) {
        map[uid].minutosTotales += Number(a.minutos_trabajados || 0);
      } else {
        map[uid].enCurso = true;
        map[uid].minutosTotales += getMinutosTranscurridos(a.hora_entrada);
      }
    });
    return Object.values(map).sort((a, b) => b.minutosTotales - a.minutosTotales);
  }, [asistencias]);

  const activosAhora = asistencias.filter((a) => !a.hora_salida);
  const totalMinutos = resumenEmpleados.reduce((sum, r) => sum + r.minutosTotales, 0);
  const pageSize = 20;
  const paginados = asistencias.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <HiOutlineClock style={{ color: 'var(--primary)' }} /> Control de Asistencia
          </h1>
          <p className="page__subtitle">
            Registro de entradas, salidas y horas trabajadas del equipo
          </p>
        </div>
        <div className="page__actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => exportarAsistenciasExcel({ asistencias, resumen: resumenEmpleados, desde, hasta })}
            disabled={asistencias.length === 0}
            style={{ minHeight: '44px' }}
          >
            <HiOutlineArrowDownTray /> Exportar Excel
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={loadData}
            disabled={loading}
            style={{ minHeight: '44px' }}
          >
            <HiOutlineArrowPath /> Actualizar
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.9rem', marginBottom: '1rem' }}>
        <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '12px', padding: '1rem 1.2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Trabajando Ahora</div>
            <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#10B981', marginTop: '0.15rem' }}>{activosAhora.length}</div>
          </div>
          <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: 'rgba(16,185,129,0.14)', color: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.35rem' }}>
            <HiOutlineUsers />
          </div>
        </div>
        <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '12px', padding: '1rem 1.2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Total Horas (rango)</div>
            <div style={{ fontSize: '1.7rem', fontWeight: 800, marginTop: '0.15rem' }}>{formatDuracionMinutos(totalMinutos)}</div>
          </div>
          <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: 'rgba(59,130,246,0.14)', color: '#60A5FA', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.35rem' }}>
            <HiOutlineClock />
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="filters-bar" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn--secondary btn--xs" style={{ minHeight: '40px' }} onClick={() => aplicarRango(0)}>Hoy</button>
          <button type="button" className="btn btn--secondary btn--xs" style={{ minHeight: '40px' }} onClick={() => aplicarRango(6)}>7 días</button>
          <button type="button" className="btn btn--secondary btn--xs" style={{ minHeight: '40px' }} onClick={() => aplicarRango(14)}>15 días</button>
          <button type="button" className="btn btn--secondary btn--xs" style={{ minHeight: '40px' }} onClick={aplicarMesActual}>Mes actual</button>
        </div>
        <input
          type="date"
          value={desde}
          onChange={(e) => setDesde(e.target.value)}
          style={{ minHeight: '44px', fontSize: '15px', colorScheme: 'dark' }}
        />
        <input
          type="date"
          value={hasta}
          onChange={(e) => setHasta(e.target.value)}
          style={{ minHeight: '44px', fontSize: '15px', colorScheme: 'dark' }}
        />
        <select
          value={usuarioFiltro}
          onChange={(e) => setUsuarioFiltro(e.target.value)}
          style={{ minHeight: '44px', minWidth: '190px', fontSize: '15px' }}
        >
          <option value="">Todos los empleados</option>
          {empleados.map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.nombre_completo} ({emp.rol})
            </option>
          ))}
        </select>
      </div>

      {/* Resumen por empleado */}
      {resumenEmpleados.length > 0 && (
        <div className="card" style={{ marginBottom: '1rem' }}>
          <h3 className="card__title" style={{ marginBottom: '0.75rem' }}>Resumen de Horas por Empleado</h3>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Empleado</th>
                  <th>Rol</th>
                  <th>Turnos</th>
                  <th>Total Horas</th>
                  <th>Estado Actual</th>
                </tr>
              </thead>
              <tbody>
                {resumenEmpleados.map((r) => (
                  <tr key={r.usuarioId}>
                    <td><strong>{r.nombre}</strong></td>
                    <td>
                      <span className={`badge badge--${r.rol === 'admin' ? 'primary' : r.rol === 'encargado' ? 'warning' : 'info'}`}>
                        {r.rol === 'admin' ? 'Admin' : r.rol === 'encargado' ? 'Encargado' : 'Vendedor'}
                      </span>
                    </td>
                    <td>{r.turnos}</td>
                    <td><strong>{formatDuracionMinutos(r.minutosTotales)}</strong></td>
                    <td>
                      <span className={`badge ${r.enCurso ? 'badge--success' : 'badge--ghost'}`}>
                        {r.enCurso ? 'En turno' : 'Fuera'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detalle de registros */}
      <div className="card">
        <h3 className="card__title" style={{ marginBottom: '0.75rem' }}>Historial Detallado</h3>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Empleado</th>
                <th>Entrada</th>
                <th>Salida</th>
                <th>Duración</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {paginados.map((a) => {
                const duracion = a.hora_salida
                  ? formatDuracionMinutos(a.minutos_trabajados)
                  : formatDuracionMinutos(getMinutosTranscurridos(a.hora_entrada));
                return (
                  <tr key={a.id}>
                    <td>
                      <strong>{a.usuarios?.nombre_completo || 'Usuario'}</strong>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {a.usuarios?.rol || ''}
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatFecha(a.hora_entrada, true)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {a.hora_salida ? formatFecha(a.hora_salida, true) : '—'}
                    </td>
                    <td><strong>{duracion}</strong></td>
                    <td>
                      <span className={`badge ${a.hora_salida ? 'badge--ghost' : 'badge--success'}`}>
                        {a.hora_salida ? 'Cerrado' : 'En curso'}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {asistencias.length === 0 && (
                <tr>
                  <td colSpan="5" className="table__empty">
                    {loading ? 'Cargando registros...' : 'No hay registros de asistencia en este rango'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={currentPage}
          totalItems={asistencias.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}
