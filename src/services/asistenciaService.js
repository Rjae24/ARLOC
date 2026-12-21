import * as XLSX from 'xlsx';
import { supabase } from '../lib/supabase';
import { formatFecha } from '../utils/formatters';

export async function getAsistenciaActiva(usuarioId) {
  if (!usuarioId) return null;
  const { data, error } = await supabase
    .from('asistencias')
    .select('*')
    .eq('usuario_id', usuarioId)
    .is('hora_salida', null)
    .order('hora_entrada', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function marcarEntrada(observacion = null) {
  const { data, error } = await supabase.rpc('marcar_entrada_asistencia', {
    p_observacion: observacion,
  });
  if (error) throw error;
  return data;
}

export async function marcarSalida(observacion = null) {
  const { data, error } = await supabase.rpc('marcar_salida_asistencia', {
    p_observacion: observacion,
  });
  if (error) throw error;
  return data;
}

export async function fetchAsistencias({ desdeISO, hastaISO, usuarioId = '' } = {}) {
  let query = supabase
    .from('asistencias')
    .select('*, usuarios(id, nombre_completo, email, rol)')
    .order('hora_entrada', { ascending: false })
    .limit(500);

  if (desdeISO) {
    query = query.gte('hora_entrada', desdeISO);
  }
  if (hastaISO) {
    query = query.lte('hora_entrada', hastaISO);
  }
  if (usuarioId) {
    query = query.eq('usuario_id', usuarioId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export function formatDuracionMinutos(totalMinutos) {
  const mins = Math.max(0, Math.floor(Number(totalMinutos) || 0));
  const horas = Math.floor(mins / 60);
  const resto = mins % 60;
  return `${horas}h ${String(resto).padStart(2, '0')}m`;
}

export function getMinutosTranscurridos(horaEntradaISO) {
  if (!horaEntradaISO) return 0;
  const diffMs = Date.now() - new Date(horaEntradaISO).getTime();
  return Math.max(0, Math.floor(diffMs / 60000));
}

export function exportarAsistenciasExcel({ asistencias = [], resumen = [], desde, hasta }) {
  const detalleRows = asistencias.map((a) => ({
    Empleado: a.usuarios?.nombre_completo || 'Usuario',
    Rol: a.usuarios?.rol || '',
    Entrada: formatFecha(a.hora_entrada, true),
    Salida: a.hora_salida ? formatFecha(a.hora_salida, true) : 'En curso',
    Duracion: a.hora_salida
      ? formatDuracionMinutos(a.minutos_trabajados)
      : formatDuracionMinutos(getMinutosTranscurridos(a.hora_entrada)),
    Minutos: a.hora_salida ? (a.minutos_trabajados || 0) : getMinutosTranscurridos(a.hora_entrada),
    Observacion: a.observacion || '',
  }));

  const resumenRows = resumen.map((r) => ({
    Empleado: r.nombre,
    Rol: r.rol,
    Turnos: r.turnos,
    TotalHoras: formatDuracionMinutos(r.minutosTotales),
    TotalMinutos: r.minutosTotales,
    EstadoActual: r.enCurso ? 'En turno' : 'Fuera',
  }));

  const wb = XLSX.utils.book_new();
  const wsResumen = XLSX.utils.json_to_sheet(resumenRows);
  const wsDetalle = XLSX.utils.json_to_sheet(detalleRows);
  XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen por Empleado');
  XLSX.utils.book_append_sheet(wb, wsDetalle, 'Detalle de Entradas');
  XLSX.writeFile(wb, `asistencia_${desde || 'inicio'}_${hasta || 'hoy'}.xlsx`);
}
