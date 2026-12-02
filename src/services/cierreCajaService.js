import { supabase } from '../lib/supabase';

export const METODOS_ARQUEO = [
  { id: 'efectivo_usd', label: 'Efectivo Divisa ($)', moneda: 'usd', esEfectivo: true },
  { id: 'efectivo_bs', label: 'Efectivo Bolívares (Bs)', moneda: 'bs', esEfectivo: true },
  { id: 'punto_venta', label: 'Punto de Venta (Bs)', moneda: 'bs', esEfectivo: false },
  { id: 'pago_movil', label: 'Pago Móvil (Bs)', moneda: 'bs', esEfectivo: false },
  { id: 'transferencia', label: 'Transferencia Bancaria (Bs)', moneda: 'bs', esEfectivo: false },
  { id: 'zelle', label: 'Zelle ($)', moneda: 'usd', esEfectivo: false },
];

function crearMapaMetodosVacio() {
  const map = {};
  for (const m of METODOS_ARQUEO) {
    map[m.id] = { monto_usd: 0, monto_bs: 0, operaciones: 0 };
  }
  map.credito = { monto_usd: 0, monto_bs: 0, operaciones: 0 };
  map.cashea = { monto_usd: 0, monto_bs: 0, operaciones: 0 };
  return map;
}

function acumularPago(mapa, metodoId, montoUsd, montoBs) {
  const key = mapa[metodoId] ? metodoId : 'efectivo_usd';
  mapa[key].monto_usd = parseFloat((mapa[key].monto_usd + (Number(montoUsd) || 0)).toFixed(2));
  mapa[key].monto_bs = parseFloat((mapa[key].monto_bs + (Number(montoBs) || 0)).toFixed(2));
  mapa[key].operaciones += 1;
}

/**
 * Busca el turno de caja abierto actualmente (del cajero o general para admin).
 */
export async function obtenerTurnoAbierto(cajeroId = null, isAdmin = true) {
  let query = supabase
    .from('turnos_caja')
    .select('*')
    .eq('estado', 'abierto')
    .order('fecha_apertura', { ascending: false })
    .limit(1);

  if (!isAdmin && cajeroId) {
    query = query.eq('cajero_id', cajeroId);
  }

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * Abre un nuevo turno de caja validando que no exista uno abierto para el cajero.
 */
export async function abrirTurnoCaja({
  cajeroId,
  cajeroNombre,
  fondoInicialUsd = 0,
  fondoInicialBs = 0,
  tasaApertura = 0,
}) {
  const { data: existente } = await supabase
    .from('turnos_caja')
    .select('id')
    .eq('estado', 'abierto')
    .eq('cajero_id', cajeroId)
    .maybeSingle();

  if (existente) {
    throw new Error('Ya tienes un turno de caja abierto actualmente.');
  }

  const { data, error } = await supabase
    .from('turnos_caja')
    .insert({
      cajero_id: cajeroId,
      cajero_nombre: cajeroNombre || 'Cajero',
      estado: 'abierto',
      fondo_inicial_usd: parseFloat(fondoInicialUsd) || 0,
      fondo_inicial_bs: parseFloat(fondoInicialBs) || 0,
      tasa_apertura: parseFloat(tasaApertura) || 0,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Calcula los totales del sistema (ventas + abonos CxC + fondo inicial) en un rango horario.
 */
export async function calcularArqueoTurno({
  fechaDesde,
  fechaHasta,
  cajeroId = null,
  isAdmin = true,
  fondoInicialUsd = 0,
  fondoInicialBs = 0,
  tasaActual = 0,
}) {
  let qFacturas = supabase
    .from('facturas')
    .select('id, total_usd, total_bs, metodos_pago, estado, fecha_emision, vendedor_id')
    .gte('fecha_emision', fechaDesde)
    .lte('fecha_emision', fechaHasta);

  if (!isAdmin && cajeroId) {
    qFacturas = qFacturas.eq('vendedor_id', cajeroId);
  }

  let qAbonos = supabase
    .from('cxc_abonos')
    .select('id, monto_usd, monto_bs, metodo, fecha, registrado_por')
    .gte('fecha', fechaDesde)
    .lte('fecha', fechaHasta);

  if (!isAdmin && cajeroId) {
    qAbonos = qAbonos.eq('registrado_por', cajeroId);
  }

  const [{ data: facturasData, error: fErr }, { data: abonosData, error: aErr }] = await Promise.all([
    qFacturas,
    qAbonos,
  ]);

  if (fErr) throw fErr;
  if (aErr) throw aErr;

  const porMetodo = crearMapaMetodosVacio();
  let totalVentasUSD = 0;
  let totalVentasBs = 0;
  let totalCreditoOtorgadoUSD = 0;
  let cantidadFacturas = 0;
  let facturasAnuladas = 0;

  for (const f of facturasData || []) {
    if (f.estado === 'anulada') {
      facturasAnuladas += 1;
      continue;
    }
    cantidadFacturas += 1;
    totalVentasUSD += Number(f.total_usd || 0);
    totalVentasBs += Number(f.total_bs || 0);

    const metodos = Array.isArray(f.metodos_pago) ? f.metodos_pago : [];
    for (const mp of metodos) {
      const mId = mp.metodo_id || mp.metodo || 'efectivo_usd';
      const u = Number(mp.monto_usd || 0);
      const b = Number(mp.monto_bs || 0) || (tasaActual > 0 ? parseFloat((u * tasaActual).toFixed(2)) : 0);

      if (mId === 'cashea') {
        if (Array.isArray(mp.desglose_inicial) && mp.desglose_inicial.length > 0) {
          for (const d of mp.desglose_inicial) {
            const dmId = d.metodo_id || 'punto_venta';
            if (dmId !== 'cashea') {
              const du = Number(d.monto_usd || 0);
              const db = Number(d.monto_bs || 0) || (tasaActual > 0 ? parseFloat((du * tasaActual).toFixed(2)) : 0);
              acumularPago(porMetodo, dmId, du, db);
            }
          }
        } else {
          acumularPago(porMetodo, mp.cashea_metodo_inicial || 'punto_venta', mp.inicial_usd || u, mp.inicial_bs || b);
        }
        acumularPago(porMetodo, 'cashea', mp.credito_cashea_usd || 0, mp.credito_cashea_bs || 0);
      } else if (mId === 'credito' || mId === 'Crédito') {
        totalCreditoOtorgadoUSD += u;
        acumularPago(porMetodo, 'credito', u, b);
      } else {
        acumularPago(porMetodo, mId, u, b);
      }
    }
  }

  let totalAbonosCxCUSD = 0;
  let totalAbonosCxCBs = 0;
  for (const ab of abonosData || []) {
    const u = Number(ab.monto_usd || 0);
    const b = Number(ab.monto_bs || 0) || (tasaActual > 0 ? parseFloat((u * tasaActual).toFixed(2)) : 0);
    totalAbonosCxCUSD += u;
    totalAbonosCxCBs += b;
    acumularPago(porMetodo, ab.metodo || 'efectivo_usd', u, b);
  }

  const efectivoEsperadoCajaUSD = parseFloat(
    (Number(fondoInicialUsd || 0) + porMetodo.efectivo_usd.monto_usd).toFixed(2)
  );
  const efectivoEsperadoCajaBs = parseFloat(
    (Number(fondoInicialBs || 0) + porMetodo.efectivo_bs.monto_bs).toFixed(2)
  );

  return {
    porMetodo,
    fondoInicialUsd: Number(fondoInicialUsd || 0),
    fondoInicialBs: Number(fondoInicialBs || 0),
    efectivoEsperadoCajaUSD,
    efectivoEsperadoCajaBs,
    totalVentasUSD: parseFloat(totalVentasUSD.toFixed(2)),
    totalVentasBs: parseFloat(totalVentasBs.toFixed(2)),
    totalAbonosCxCUSD: parseFloat(totalAbonosCxCUSD.toFixed(2)),
    totalAbonosCxCBs: parseFloat(totalAbonosCxCBs.toFixed(2)),
    totalCreditoOtorgadoUSD: parseFloat(totalCreditoOtorgadoUSD.toFixed(2)),
    cantidadFacturas,
    facturasAnuladas,
  };
}

export async function cerrarTurnoCaja({
  turnoId,
  cerradoPor,
  tasaCierre,
  totalesSistema,
  totalesDeclarados,
  diferenciaUsd,
  diferenciaBs,
  totalVentasUsd,
  totalAbonosCxcUsd,
  cantidadFacturas,
  observaciones = '',
}) {
  const { data, error } = await supabase
    .from('turnos_caja')
    .update({
      estado: 'cerrado',
      fecha_cierre: new Date().toISOString(),
      cerrado_por: cerradoPor,
      tasa_cierre: parseFloat(tasaCierre) || 0,
      totales_sistema: totalesSistema,
      totales_declarados: totalesDeclarados,
      diferencia_usd: parseFloat(diferenciaUsd) || 0,
      diferencia_bs: parseFloat(diferenciaBs) || 0,
      total_ventas_usd: parseFloat(totalVentasUsd) || 0,
      total_abonos_cxc_usd: parseFloat(totalAbonosCxcUsd) || 0,
      cantidad_facturas: cantidadFacturas || 0,
      observaciones: observaciones.trim(),
    })
    .eq('id', turnoId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function listarHistorialTurnos({ limit = 30 } = {}) {
  const { data, error } = await supabase
    .from('turnos_caja')
    .select('*')
    .eq('estado', 'cerrado')
    .order('fecha_cierre', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
}
