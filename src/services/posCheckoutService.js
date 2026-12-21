import { supabase } from '../lib/supabase';
import { METODOS_PAGO, METODOS_INICIAL_CASHEA } from '../utils/constants';
import { asegurarStockConAutoUnbox } from './posInventoryBridgeService';
import { registrarMovimientoInventario } from './kardexService';
import { contabilizarVentaEnTiempoReal } from './contabilidadAutomatizacionService';

/**
 * Calcula los montos totales, pagos con Cashea, crédito directo y saldo restante.
 */
export function calcularResumenPagosPOS(metodosPago = [], totalUSD = 0, tasaHoy = null) {
  const tasa = tasaHoy ? parseFloat(tasaHoy.tasa_usd_bs) : 0;
  const totalBs = tasa > 0 ? totalUSD * tasa : 0;

  const tieneCashea = metodosPago.some((mp) => mp.metodo === 'cashea');
  const casheaItem = metodosPago.find((mp) => mp.metodo === 'cashea');
  const otrosPagos = metodosPago
    .filter((mp) => mp.metodo !== 'cashea')
    .reduce((sum, mp) => sum + parseFloat(mp.monto_usd || 0), 0);

  const casheaInicial = tieneCashea ? parseFloat(casheaItem?.monto_usd || 0) : 0;
  const totalPagadoEnTienda = otrosPagos + casheaInicial;
  const restante = tieneCashea
    ? casheaInicial <= 0
      ? Math.max(0, parseFloat((totalUSD - otrosPagos).toFixed(2)))
      : 0
    : Math.max(0, parseFloat((totalUSD - totalPagadoEnTienda).toFixed(2)));

  const tieneCredito = metodosPago.some((mp) => mp.metodo === 'credito');
  const montoCredito = metodosPago
    .filter((mp) => mp.metodo === 'credito')
    .reduce((s, mp) => s + parseFloat(mp.monto_usd || 0), 0);

  return {
    tasa,
    totalBs,
    tieneCashea,
    otrosPagos,
    casheaInicial,
    totalPagadoEnTienda,
    restante,
    tieneCredito,
    montoCredito,
  };
}

/**
 * Construye el arreglo `metodos_pago` estructurado para almacenar en `facturas`.
 */
export function construirMetodosStoragePOS({
  metodosPago,
  tieneCashea,
  tasa,
  totalPagadoEnTienda,
  totalUSD,
}) {
  const desgloseInicial = tieneCashea
    ? metodosPago.map((mp) => {
        if (mp.metodo === 'cashea') {
          const metodoInicialConfig = METODOS_INICIAL_CASHEA.find((m) => m.id === mp.cashea_metodo_inicial);
          const montoUSD = parseFloat(mp.monto_usd || 0);
          const montoBs = mp.monto_bs
            ? parseFloat(mp.monto_bs)
            : tasa > 0
            ? parseFloat((montoUSD * tasa).toFixed(2))
            : 0;
          return {
            metodo: metodoInicialConfig?.label || 'Punto de Venta',
            metodo_id: mp.cashea_metodo_inicial || 'punto_venta',
            monto_usd: montoUSD,
            monto_bs: montoBs,
            referencia: mp.cashea_referencia_inicial || '',
          };
        }
        const montoUSD = parseFloat(mp.monto_usd || 0);
        const montoBs = mp.monto_bs
          ? parseFloat(mp.monto_bs)
          : tasa > 0
          ? parseFloat((montoUSD * tasa).toFixed(2))
          : 0;
        return {
          metodo: METODOS_PAGO.find((m) => m.id === mp.metodo)?.label || mp.metodo,
          metodo_id: mp.metodo,
          monto_usd: montoUSD,
          monto_bs: montoBs,
          referencia: mp.referencia || '',
          titular: mp.zelle_titular || '',
        };
      })
    : [];

  return metodosPago.map((mp) => {
    const montoUSD = parseFloat(mp.monto_usd || 0);
    const montoBs = mp.monto_bs
      ? parseFloat(mp.monto_bs)
      : tasa > 0
      ? parseFloat((montoUSD * tasa).toFixed(2))
      : 0;

    if (mp.metodo === 'cashea') {
      const inicialUSD = totalPagadoEnTienda;
      const inicialBs = parseFloat((inicialUSD * tasa).toFixed(2));
      const creditoUSD = Math.max(0, parseFloat((totalUSD - totalPagadoEnTienda).toFixed(2)));
      const creditoBs = parseFloat((creditoUSD * tasa).toFixed(2));
      const metodoInicialConfig = METODOS_INICIAL_CASHEA.find((m) => m.id === mp.cashea_metodo_inicial);
      return {
        metodo: 'Cashea',
        metodo_id: 'cashea',
        monto_usd: montoUSD,
        monto_bs: montoBs,
        inicial_usd: inicialUSD,
        inicial_bs: inicialBs,
        cashea_metodo_inicial: mp.cashea_metodo_inicial || 'punto_venta',
        cashea_metodo_inicial_label: metodoInicialConfig?.label || 'Punto de Venta',
        cashea_referencia_inicial: mp.cashea_referencia_inicial || '',
        credito_cashea_usd: creditoUSD,
        credito_cashea_bs: creditoBs,
        referencia: mp.referencia || '',
        desglose_inicial: desgloseInicial,
      };
    }

    return {
      metodo: METODOS_PAGO.find((m) => m.id === mp.metodo)?.label || mp.metodo,
      metodo_id: mp.metodo,
      monto_usd: montoUSD,
      monto_bs: montoBs,
      ...(mp.referencia && { referencia: mp.referencia }),
      ...(mp.zelle_titular && { zelle_titular: mp.zelle_titular }),
      ...(mp.zelle_email && { zelle_email: mp.zelle_email }),
    };
  });
}

/**
 * Valida las reglas de negocio de los métodos de pago antes de facturar.
 */
export function validarMetodosPagoPOS(metodosPago = []) {
  for (const mp of metodosPago) {
    if (!mp.metodo) {
      return 'Seleccione el método de pago';
    }
    if (mp.metodo === 'zelle') {
      if (!mp.zelle_titular?.trim()) return 'Ingrese el nombre del titular/emisor de Zelle';
      if (!mp.zelle_email?.trim()) return 'Ingrese el correo del emisor de Zelle';
    } else if (mp.metodo === 'cashea') {
      if (!mp.referencia?.trim()) return 'Ingrese el N° de orden / comprobante Cashea';
      if (parseFloat(mp.monto_usd || 0) <= 0) return 'Ingrese el monto de la inicial pagada en Cashea';
    } else if (METODOS_PAGO.find((m) => m.id === mp.metodo)?.requiereReferencia) {
      if (!mp.referencia?.trim()) {
        return `Ingrese el número de referencia para ${METODOS_PAGO.find((m) => m.id === mp.metodo)?.label}`;
      }
    }
  }
  return null;
}

/**
 * Ejecuta el checkout completo en POS:
 * 1. Auto-Unboxing / validación de stock.
 * 2. Creación de factura y detalles.
 * 3. Descuento de combos detallados (await) + Kárdex exacto.
 * 4. Contabilización automática.
 */
export async function procesarEmisionFacturaPOS({
  carrito,
  clienteSeleccionado,
  profile,
  tasaHoy,
  totalUSD,
  totalBs,
  metodosPago,
  tieneCashea,
  totalPagadoEnTienda,
  onAutoUnboxToast,
}) {
  const stockActualizadoMap = {};

  // 1. Asegurar disponibilidad de stock y ejecutar Auto-Unbox
  for (const item of carrito) {
    const resultadoStock = await asegurarStockConAutoUnbox({
      productoId: item.producto_id,
      cantidadRequerida: item.cantidad,
      usuarioId: profile.id,
    });
    stockActualizadoMap[item.producto_id] = resultadoStock;
    if (resultadoStock.autoUnboxed && resultadoStock.mensaje && onAutoUnboxToast) {
      onAutoUnboxToast(resultadoStock.mensaje);
    }
  }

  // 2. Generar número de factura e insertar cabecera
  const { data: numData, error: numError } = await supabase.rpc('generar_numero_factura');
  if (numError) throw numError;

  const tasa = parseFloat(tasaHoy.tasa_usd_bs);
  const metodosStorage = construirMetodosStoragePOS({
    metodosPago,
    tieneCashea,
    tasa,
    totalPagadoEnTienda,
    totalUSD,
  });

  const invoicePayload = {
    numero_factura: numData,
    cliente_id: clienteSeleccionado?.id || null,
    vendedor_id: profile.id,
    tasa_id: tasaHoy.id,
    descuento_usd: 0,
    total_usd: totalUSD,
    total_bs: totalBs,
    metodos_pago: metodosStorage,
  };

  let factura;
  let { data: factData, error: factError } = await supabase.from('facturas').insert(invoicePayload).select().single();

  if (factError && factError.code === '23505' && factError.message?.includes('facturas_numero_factura_key')) {
    const { data: nuevoNum } = await supabase.rpc('generar_numero_factura');
    if (nuevoNum) {
      invoicePayload.numero_factura = nuevoNum;
      const retryRes = await supabase.from('facturas').insert(invoicePayload).select().single();
      factData = retryRes.data;
      factError = retryRes.error;
    }
  }

  if (factError) {
    if (factError.message?.includes('subtotal_usd')) {
      const { data: retryData, error: retryError } = await supabase
        .from('facturas')
        .insert({ ...invoicePayload, subtotal_usd: totalUSD })
        .select()
        .single();
      if (retryError) throw retryError;
      factura = retryData;
    } else {
      throw factError;
    }
  } else {
    factura = factData;
  }

  // 3. Insertar detalles de factura
  const detallesBase = carrito.map((item) => ({
    factura_id: factura.id,
    producto_id: item.producto_id,
    producto_nombre: item.producto_nombre,
    cantidad: item.cantidad,
    precio_unitario_usd: item.precio_unitario,
  }));

  const { error: detError } = await supabase.from('detalles_factura').insert(detallesBase);

  if (detError) {
    if (detError.message?.includes('subtotal_usd') || detError.code === '23502') {
      const detallesConSubtotal = carrito.map((item) => ({
        ...detallesBase.find((d) => d.producto_id === item.producto_id),
        subtotal_usd: item.subtotal,
      }));
      const { error: detRetryError } = await supabase.from('detalles_factura').insert(detallesConSubtotal);
      if (detRetryError) throw detRetryError;
    } else {
      throw detError;
    }
  }

  // 4. Descuento de combos y registro exacto en el Kárdex (con await)
  for (const item of carrito) {
    const infoStock = stockActualizadoMap[item.producto_id];

    if (infoStock?.esCombo && infoStock?.detalladoOrigenId) {
      const cantDetallada = infoStock.unidadesTotalesDetalladas;
      const { error: comboRpcErr } = await supabase.rpc('descontar_stock_combo_pos', {
        p_detallado_id: infoStock.detalladoOrigenId,
        p_cantidad: cantDetallada,
        p_referencia: `Venta ${factura.numero_factura} (Vía Combo: ${item.producto_nombre})`,
        p_factura_id: factura.id,
        p_combo_id: item.producto_id,
      });

      if (comboRpcErr) {
        console.warn('Fallback descuento combo:', comboRpcErr.message);
        const { data: origProd } = await supabase
          .from('productos')
          .select('stock')
          .eq('id', infoStock.detalladoOrigenId)
          .single();

        if (origProd) {
          const stockAntes = Number(origProd.stock || 0);
          const nuevoStock = Math.max(0, stockAntes - cantDetallada);
          await supabase
            .from('productos')
            .update({ stock: nuevoStock })
            .eq('id', infoStock.detalladoOrigenId);

          await registrarMovimientoInventario({
            productoId: infoStock.detalladoOrigenId,
            tipo: 'venta',
            cantidad: -cantDetallada,
            stockAnterior: stockAntes,
            stockNuevo: nuevoStock,
            referencia: `Venta ${factura.numero_factura} (Vía Combo: ${item.producto_nombre})`,
            usuarioId: profile.id,
            detalles: { factura_id: factura.id, combo_id: item.producto_id },
          });
        }
      }
    } else {
      const stockAntes = infoStock?.stockAntesVenta ?? Number(item.stock_disponible || 0);
      const stockDespues = Math.max(0, Number((stockAntes - item.cantidad).toFixed(3)));
      await registrarMovimientoInventario({
        productoId: item.producto_id,
        tipo: 'venta',
        cantidad: -item.cantidad,
        stockAnterior: stockAntes,
        stockNuevo: stockDespues,
        referencia: `Venta Factura ${factura.numero_factura}`,
        usuarioId: profile.id,
        detalles: { factura_id: factura.id },
      });
    }
  }

  // 5. Contabilización automática en tiempo real (desactivada mientras el módulo Contabilidad esté oculto)
  const contabilidadActiva = false;
  if (contabilidadActiva) {
    contabilizarVentaEnTiempoReal({
      factura: { ...factura, cliente: clienteSeleccionado || null },
      metodosPago: metodosStorage,
      tasa: Number(tasaHoy?.tasa_usd_bs) || 1,
    }).catch((err) => console.error('Error en contabilización automática POS:', err));
  }

  return {
    factura,
    numData: factura.numero_factura,
    metodosStorage,
  };
}
