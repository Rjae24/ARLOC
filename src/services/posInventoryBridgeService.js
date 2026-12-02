import { supabase } from '../lib/supabase';
import { parseProductoMeta } from '../utils/productoMetaUtils';
import { registrarMovimientoInventario } from './kardexService';

/**
 * Calcula la disponibilidad real de un producto en POS considerando:
 * - Su stock propio.
 * - Si es detallado: el stock convertible desde su empaque padre.
 * - Si es combo detallado: cuántas unidades de combo se pueden armar desde el detallado origen (y su padre).
 */
export function calcularDisponibilidadProducto(producto, mapaProductosPorId = {}) {
  const meta = parseProductoMeta(producto);
  const stockPropio = Number(producto?.stock || 0);

  if (meta.esComboDetallado && meta.detalladoOrigenId) {
    const origen = mapaProductosPorId[meta.detalladoOrigenId];
    if (!origen) return stockPropio;
    const stockOrigenEfectivo = calcularDisponibilidadProducto(origen, mapaProductosPorId);
    const consumo = Math.max(1, meta.unidadesQueConsume || 1);
    return Math.floor(stockOrigenEfectivo / consumo);
  }

  if (meta.esDetallado && meta.padreId) {
    const padre = mapaProductosPorId[meta.padreId];
    const stockPadre = Number(padre?.stock || 0);
    const factor = Math.max(1, meta.factor || 1);
    return stockPropio + stockPadre * factor;
  }

  return stockPropio;
}

/**
 * Enriquece una lista de resultados de búsqueda en POS consultando en bloque
 * los productos padre/origen necesarios para calcular `stock_efectivo`.
 */
export async function enriquecerProductosParaPOS(productos = []) {
  if (!productos.length) return [];

  const mapa = {};
  productos.forEach((p) => {
    mapa[p.id] = p;
  });

  const idsFaltantes = new Set();
  productos.forEach((p) => {
    const meta = parseProductoMeta(p);
    if (meta.esDetallado && meta.padreId && !mapa[meta.padreId]) {
      idsFaltantes.add(meta.padreId);
    }
    if (meta.esComboDetallado && meta.detalladoOrigenId && !mapa[meta.detalladoOrigenId]) {
      idsFaltantes.add(meta.detalladoOrigenId);
    }
  });

  if (idsFaltantes.size > 0) {
    const { data: relacionados } = await supabase
      .from('productos')
      .select('*')
      .in('id', Array.from(idsFaltantes));

    const idsPadresDeOrigen = new Set();
    (relacionados || []).forEach((rel) => {
      mapa[rel.id] = rel;
      const metaRel = parseProductoMeta(rel);
      if (metaRel.esDetallado && metaRel.padreId && !mapa[metaRel.padreId]) {
        idsPadresDeOrigen.add(metaRel.padreId);
      }
    });

    if (idsPadresDeOrigen.size > 0) {
      const { data: abuelos } = await supabase
        .from('productos')
        .select('*')
        .in('id', Array.from(idsPadresDeOrigen));
      (abuelos || []).forEach((a) => {
        mapa[a.id] = a;
      });
    }
  }

  return productos
    .map((p) => {
      const meta = parseProductoMeta(p);
      const stockEfectivo = calcularDisponibilidadProducto(p, mapa);
      return {
        ...p,
        stock_efectivo: stockEfectivo,
        _meta: meta,
      };
    })
    .filter((p) => p.stock_efectivo > 0);
}

/**
 * Servicio encargado de gestionar el stock antes y durante el checkout en POS:
 * 1. Resuelve productos combo (ej: "Media Caja" que consume N unidades de "Cigarros Sueltos").
 * 2. Verifica si el producto detallado tiene suficiente stock.
 * 3. Si falta stock, realiza la APERTURA AUTOMÁTICA de cajas/empaques cerrados (Auto-Unboxing).
 * 4. Retorna el stock actualizado antes de descontar la venta para auditoría exacta en Kárdex.
 */
export async function asegurarStockConAutoUnbox({
  productoId,
  cantidadRequerida,
  usuarioId = null,
}) {
  const { data: producto, error: prodErr } = await supabase
    .from('productos')
    .select('*')
    .eq('id', productoId)
    .single();

  if (prodErr || !producto) {
    throw new Error('No se pudo verificar el producto en la base de datos.');
  }

  const meta = parseProductoMeta(producto);

  // CASO A: Es un COMBO DETALLADO (Ej. Media Caja de Cigarros)
  if (meta.esComboDetallado && meta.detalladoOrigenId) {
    const consumo = Math.max(1, meta.unidadesQueConsume || 1);
    const unidadesTotalesNecesarias = cantidadRequerida * consumo;
    const resultadoOrigen = await asegurarStockConAutoUnbox({
      productoId: meta.detalladoOrigenId,
      cantidadRequerida: unidadesTotalesNecesarias,
      usuarioId,
    });
    return {
      productoFinal: producto,
      esCombo: true,
      detalladoOrigenId: meta.detalladoOrigenId,
      unidadesTotalesDetalladas: unidadesTotalesNecesarias,
      stockAntesVenta: Number(resultadoOrigen.productoFinal.stock || 0),
      autoUnboxed: resultadoOrigen.autoUnboxed,
      mensaje: resultadoOrigen.mensaje,
    };
  }

  // CASO B: Es un DETALLADO DIRECTO (Ej. Cigarros Sueltos)
  if (meta.esDetallado && meta.padreId) {
    const stockActualDetallado = Number(producto.stock || 0);

    if (stockActualDetallado >= cantidadRequerida) {
      return {
        productoFinal: producto,
        stockAntesVenta: stockActualDetallado,
        autoUnboxed: false,
      };
    }

    const faltante = cantidadRequerida - stockActualDetallado;
    const factor = Math.max(1, meta.factor || 1);
    const empaquesNecesarios = Math.ceil(faltante / factor);

    const { data: padre, error: padreErr } = await supabase
      .from('productos')
      .select('*')
      .eq('id', meta.padreId)
      .single();

    if (padreErr || !padre) {
      throw new Error(`Stock insuficiente (${stockActualDetallado} disponibles). No se encontró el empaque cerrado para abrir.`);
    }

    const stockPadre = Number(padre.stock || 0);
    if (stockPadre < empaquesNecesarios) {
      throw new Error(
        `Stock insuficiente de ${producto.nombre}. Disponibles sueltas: ${stockActualDetallado}. ` +
        `Se necesitan abrir ${empaquesNecesarios} empaques de "${padre.nombre}", pero solo hay ${stockPadre} en almacén.`
      );
    }

    const unidadesSumadas = empaquesNecesarios * factor;
    const nuevoStockDetallado = stockActualDetallado + unidadesSumadas;

    const { data: rpcData, error: rpcErr } = await supabase.rpc('desincorporar_empaque', {
      p_producto_detallado_id: producto.id,
      p_cantidad_empaques: empaquesNecesarios,
    });

    if (rpcErr || !rpcData?.success) {
      const nuevoStockPadre = stockPadre - empaquesNecesarios;
      const [upPadre, upDetallado] = await Promise.all([
        supabase.from('productos').update({ stock: nuevoStockPadre }).eq('id', padre.id),
        supabase.from('productos').update({ stock: nuevoStockDetallado }).eq('id', producto.id),
      ]);

      if (upPadre.error || upDetallado.error) {
        throw new Error(rpcErr?.message || 'Error al ejecutar la apertura automática de empaque en la base de datos.');
      }

      await Promise.all([
        registrarMovimientoInventario({
          productoId: padre.id,
          tipo: 'apertura_empaque',
          cantidad: -empaquesNecesarios,
          stockAnterior: stockPadre,
          stockNuevo: nuevoStockPadre,
          referencia: `Apertura automática en Caja (-${empaquesNecesarios} para ${producto.nombre})`,
          usuarioId,
          detalles: { producto_detallado_id: producto.id, unidades_generadas: unidadesSumadas },
        }),
        registrarMovimientoInventario({
          productoId: producto.id,
          tipo: 'apertura_empaque',
          cantidad: unidadesSumadas,
          stockAnterior: stockActualDetallado,
          stockNuevo: nuevoStockDetallado,
          referencia: `Apertura automática (+${unidadesSumadas} desde ${padre.nombre})`,
          usuarioId,
          detalles: { empaques_abiertos: empaquesNecesarios, padre_id: padre.id },
        }),
      ]);
    }

    const stockFinalDetallado = Number(rpcData?.detallado_stock_nuevo ?? nuevoStockDetallado);
    producto.stock = stockFinalDetallado;
    return {
      productoFinal: producto,
      stockAntesVenta: stockFinalDetallado,
      autoUnboxed: true,
      mensaje: `¡Se abrió automáticamente ${empaquesNecesarios} caja(s) de "${padre.nombre}" (+${unidadesSumadas} sueltas)!`,
    };
  }

  // CASO C: Producto estándar
  const stockActual = Number(producto.stock || 0);
  if (stockActual < cantidadRequerida) {
    throw new Error(`Stock insuficiente de ${producto.nombre}. Disponible: ${producto.stock}`);
  }

  return {
    productoFinal: producto,
    stockAntesVenta: stockActual,
    autoUnboxed: false,
  };
}
