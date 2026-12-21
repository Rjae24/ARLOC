import { supabase } from '../lib/supabase';

const STORAGE_KEY_CONFIG = 'arluc_cxc_config';
const STORAGE_KEY_ABONOS = 'arluc_cxc_abonos';
const STORAGE_KEY_CLIENTES_CREDITO = 'arluc_clientes_credito_config';

export const DEFAULT_CXC_CONFIG = {
  diasGracia: 15,
  porcentajeRecargo: 5,
  aplicarRecargoAutomatico: true,
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getClientesCreditoMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CLIENTES_CREDITO);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error al leer configuración local de crédito de clientes:', e);
  }
  return {};
}

export function saveClienteCreditoLocal(clienteId, { linea_credito, credito_activo, moneda_credito }) {
  try {
    const map = getClientesCreditoMap();
    map[clienteId] = {
      linea_credito: parseFloat(linea_credito) || 0,
      credito_activo: !!credito_activo,
      moneda_credito: moneda_credito || 'usd',
    };
    localStorage.setItem(STORAGE_KEY_CLIENTES_CREDITO, JSON.stringify(map));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('arluc_clientes_credito_updated', { detail: map }));
    }
    return map[clienteId];
  } catch (e) {
    console.error('Error al guardar crédito local del cliente:', e);
    return null;
  }
}

export async function saveClienteCreditoDB(clienteId, { linea_credito, credito_activo, moneda_credito }) {
  const payload = {
    linea_credito: parseFloat(linea_credito) || 0,
    credito_activo: !!credito_activo,
    moneda_credito: moneda_credito || 'usd',
  };
  saveClienteCreditoLocal(clienteId, payload);
  const { error } = await supabase.from('clientes').update(payload).eq('id', clienteId);
  if (error) throw error;
  return payload;
}

export function mergeClienteCredito(cliente) {
  if (!cliente) return cliente;
  const map = getClientesCreditoMap();
  const local = map[cliente.id] || {};
  return {
    ...cliente,
    linea_credito: cliente.linea_credito !== undefined ? cliente.linea_credito : (local.linea_credito ?? 0),
    credito_activo: cliente.credito_activo !== undefined ? cliente.credito_activo : (local.credito_activo ?? false),
    moneda_credito: cliente.moneda_credito || local.moneda_credito || 'usd',
  };
}

export function getCxCConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CONFIG);
    if (raw) {
      return { ...DEFAULT_CXC_CONFIG, ...JSON.parse(raw) };
    }
  } catch (e) {
    console.error('Error al leer configuración de CxC:', e);
  }
  return DEFAULT_CXC_CONFIG;
}

export async function fetchCxCConfigFromDB() {
  try {
    const { data, error } = await supabase
      .from('cxc_config')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    if (data) {
      const mapped = {
        diasGracia: Number(data.dias_gracia ?? DEFAULT_CXC_CONFIG.diasGracia),
        porcentajeRecargo: Number(data.porcentaje_recargo ?? DEFAULT_CXC_CONFIG.porcentajeRecargo),
        aplicarRecargoAutomatico: Boolean(data.aplicar_recargo_automatico),
      };
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(mapped));
      return mapped;
    }
  } catch (e) {
    console.warn('Error cargando configuración CxC desde Supabase, usando caché local:', e.message);
  }
  return getCxCConfig();
}

export async function saveCxCConfig(cfg) {
  const data = { ...DEFAULT_CXC_CONFIG, ...cfg };
  try {
    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(data));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('arluc_cxc_config_updated', { detail: data }));
    }
    const { data: existing } = await supabase
      .from('cxc_config')
      .select('id, empresa_id')
      .limit(1)
      .maybeSingle();
    const { error } = await supabase.from('cxc_config').upsert({
      id: existing?.id || 'default',
      ...(existing?.empresa_id ? { empresa_id: existing.empresa_id } : {}),
      dias_gracia: data.diasGracia,
      porcentaje_recargo: data.porcentajeRecargo,
      aplicar_recargo_automatico: data.aplicarRecargoAutomatico,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.warn('Advertencia guardando cxc_config en Supabase:', error.message);
    }
  } catch (e) {
    console.error('Error al guardar configuración de CxC:', e);
  }
  return data;
}

export function getAbonosCxC() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ABONOS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error al leer abonos de CxC:', e);
  }
  return {};
}

function setAbonosCache(map) {
  try {
    localStorage.setItem(STORAGE_KEY_ABONOS, JSON.stringify(map));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('arluc_cxc_abonos_updated', { detail: map }));
    }
  } catch (e) {
    console.warn('No se pudo actualizar caché local de abonos:', e);
  }
}

function mapRowsToAbonosMap(rows = []) {
  const map = {};
  for (const row of rows) {
    const fid = row.factura_id;
    if (!map[fid]) map[fid] = [];
    map[fid].push({
      id: row.id,
      factura_id: row.factura_id,
      fecha: row.fecha || row.created_at,
      monto_usd: Number(row.monto_usd || 0),
      monto_bs: Number(row.monto_bs || 0),
      metodo: row.metodo || 'efectivo_usd',
      referencia: row.referencia || '',
      notas: row.notas || '',
      registrado_por: row.registrado_por || null,
    });
  }
  return map;
}

/**
 * Sincroniza y obtiene todos los abonos de CxC desde Supabase.
 * Si la tabla está vacía y existen abonos locales de facturas reales, los migra automáticamente.
 */
export async function fetchAbonosCxCFromDB(facturasValidasIds = null) {
  try {
    const { data, error } = await supabase
      .from('cxc_abonos')
      .select('*')
      .order('fecha', { ascending: true });

    if (error) throw error;

    let rows = data || [];
    if (rows.length === 0) {
      const localMap = getAbonosCxC();
      const validSet = Array.isArray(facturasValidasIds) ? new Set(facturasValidasIds) : null;
      const toInsert = [];

      Object.entries(localMap).forEach(([facturaId, lista]) => {
        if (!UUID_REGEX.test(facturaId)) return;
        if (validSet && !validSet.has(facturaId)) return;
        (lista || []).forEach((a) => {
          const montoUsd = parseFloat(a.monto_usd || 0);
          if (montoUsd > 0) {
            toInsert.push({
              factura_id: facturaId,
              monto_usd: montoUsd,
              monto_bs: parseFloat(a.monto_bs || 0),
              metodo: a.metodo || 'efectivo_usd',
              referencia: a.referencia || '',
              notas: a.notas || '',
              fecha: a.fecha || new Date().toISOString(),
            });
          }
        });
      });

      if (toInsert.length > 0) {
        const { data: migrated, error: migErr } = await supabase
          .from('cxc_abonos')
          .insert(toInsert)
          .select();
        if (!migErr && migrated) {
          rows = migrated;
        }
      }
    }

    const map = mapRowsToAbonosMap(rows);
    setAbonosCache(map);
    return map;
  } catch (e) {
    console.warn('Error cargando abonos CxC desde Supabase, usando caché local:', e.message);
    return getAbonosCxC();
  }
}

export async function registrarAbonoCxC(facturaId, abono, usuarioId = null) {
  const payload = {
    factura_id: facturaId,
    monto_usd: parseFloat(abono.monto_usd),
    monto_bs: parseFloat(abono.monto_bs || 0),
    metodo: abono.metodo || 'efectivo_usd',
    referencia: abono.referencia || '',
    notas: abono.notas || '',
    registrado_por: usuarioId || null,
    fecha: abono.fecha || new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('cxc_abonos')
    .insert(payload)
    .select()
    .single();

  if (error) throw error;

  const nuevo = {
    id: data.id,
    factura_id: data.factura_id,
    fecha: data.fecha || data.created_at,
    monto_usd: Number(data.monto_usd),
    monto_bs: Number(data.monto_bs || 0),
    metodo: data.metodo,
    referencia: data.referencia || '',
    notas: data.notas || '',
    registrado_por: data.registrado_por,
  };

  const todos = getAbonosCxC();
  todos[facturaId] = [...(todos[facturaId] || []), nuevo];
  setAbonosCache(todos);
  return nuevo;
}

export async function eliminarAbonoCxC(facturaId, abonoId) {
  if (UUID_REGEX.test(String(abonoId))) {
    const { error } = await supabase.from('cxc_abonos').delete().eq('id', abonoId);
    if (error) throw error;
  }

  const todos = getAbonosCxC();
  if (todos[facturaId]) {
    todos[facturaId] = todos[facturaId].filter((a) => a.id !== abonoId);
    setAbonosCache(todos);
  }
}

export function calcularMoraYSaldo({
  montoOriginalUSD = 0,
  totalAbonadoUSD = 0,
  diasTranscurridos = 0,
  diasGracia = 15,
  porcentajeRecargo = 5,
  aplicarRecargoAutomatico = true,
  recargoCustom = undefined,
}) {
  const original = parseFloat(montoOriginalUSD) || 0;
  const abonado = parseFloat(totalAbonadoUSD) || 0;

  if (abonado >= original) {
    return {
      recargoUSD: 0,
      saldoPendienteUSD: 0,
      capitalPendienteUSD: 0,
      esSolvente: true,
      esVencida: false,
    };
  }

  const capitalPendienteUSD = Math.max(0, parseFloat((original - abonado).toFixed(2)));
  const pct = recargoCustom !== undefined ? parseFloat(recargoCustom) || 0 : porcentajeRecargo;

  const tieneMora =
    (aplicarRecargoAutomatico && diasTranscurridos >= diasGracia && capitalPendienteUSD > 0) ||
    (recargoCustom !== undefined && capitalPendienteUSD > 0);

  const recargoUSD = tieneMora ? parseFloat(((capitalPendienteUSD * pct) / 100).toFixed(2)) : 0;
  const saldoPendienteUSD = parseFloat((capitalPendienteUSD + recargoUSD).toFixed(2));

  return {
    recargoUSD,
    saldoPendienteUSD,
    capitalPendienteUSD,
    esSolvente: saldoPendienteUSD === 0,
    esVencida: diasTranscurridos >= diasGracia && saldoPendienteUSD > 0,
  };
}

export function calcularDiasTranscurridos(fechaEmision) {
  if (!fechaEmision) return 0;
  const emision = new Date(fechaEmision).getTime();
  const hoy = Date.now();
  const diffMs = hoy - emision;
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function extraerCreditoFactura(factura) {
  if (!factura || factura.estado === 'anulada') {
    return { tieneCredito: false, montoUSD: 0, montoBs: 0, tipo: null };
  }

  const metodos = Array.isArray(factura.metodos_pago) ? factura.metodos_pago : [];
  let creditoTotalUSD = 0;
  let creditoTotalBs = 0;
  let tipoCredito = null;

  for (const m of metodos) {
    if (m.metodo_id === 'credito' || m.metodo === 'Crédito' || m.metodo === 'credito') {
      const u = parseFloat(m.monto_usd || 0);
      const b = parseFloat(m.monto_bs || 0);
      if (u > 0 || b > 0) {
        creditoTotalUSD += u;
        creditoTotalBs += b;
        tipoCredito = 'directo';
      }
    }
  }

  return {
    tieneCredito: creditoTotalUSD > 0,
    montoUSD: parseFloat(creditoTotalUSD.toFixed(2)),
    montoBs: parseFloat(creditoTotalBs.toFixed(2)),
    tipo: tipoCredito,
  };
}

export function generarMensajeCobroWhatsApp({ cliente, cuenta, saldoTotalUSD, saldoTotalBs, dias, recargoUSD, porcentajeRecargo, empresa }) {
  const nombreCliente = cliente?.nombre || 'Estimado(a) Cliente';
  const nombreEmpresa = empresa?.nombre || 'Comercializadora ARLUC';
  const telefonoEmpresa = empresa?.telefono ? ` al ${empresa.telefono}` : '';

  let msg = `Hola *${nombreCliente}*, le saludamos cordialmente de *${nombreEmpresa}*.\n\n`;
  msg += `Le recordamos que posee una cuenta pendiente por cobrar asociada a su compra (Factura *${cuenta.numero_factura}*).\n`;
  msg += `⏳ Han transcurrido *${dias} día(s)* desde su emisión.\n`;

  if (recargoUSD > 0) {
    msg += `⚠️ Su saldo incluye un recargo por mora del *${porcentajeRecargo}%* ($${recargoUSD.toFixed(2)} USD).\n`;
  }

  msg += `💰 *Saldo Pendiente a la fecha:* $${saldoTotalUSD.toFixed(2)} USD`;
  if (saldoTotalBs > 0) {
    msg += ` (Aprox. Bs. ${saldoTotalBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`;
  }
  msg += `\n\nPor favor comuníquese con nosotros${telefonoEmpresa} para coordinar su pago o reporte de abono. ¡Muchas gracias!`;

  return encodeURIComponent(msg);
}
