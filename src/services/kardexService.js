import { supabase } from '../lib/supabase';

/**
 * Servicio para registrar y auditar cada movimiento físico del inventario (Kárdex).
 * Registra aperturas de empaque (automáticas o manuales), ventas, compras y ajustes.
 */

export async function registrarMovimientoInventario({
  productoId,
  tipo, // 'apertura_empaque' | 'venta' | 'compra' | 'ajuste'
  cantidad,
  stockAnterior,
  stockNuevo,
  referencia = '',
  usuarioId = null,
  detalles = {},
}) {
  try {
    const { error } = await supabase.from('movimientos_inventario').insert({
      producto_id: productoId,
      tipo,
      cantidad,
      stock_anterior: stockAnterior,
      stock_nuevo: stockNuevo,
      referencia,
      usuario_id: usuarioId,
      detalles,
    });
    if (error) {
      console.warn('Advertencia al registrar movimiento de inventario:', error.message);
    }
  } catch (err) {
    console.warn('Error silencioso en kardex:', err);
  }
}

export async function fetchMovimientosInventario({ limit = 100, productoId = null } = {}) {
  try {
    let query = supabase
      .from('movimientos_inventario')
      .select('*, productos(nombre, sku), usuarios:usuario_id(nombre_completo)')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (productoId) {
      query = query.eq('producto_id', productoId);
    }

    const { data, error } = await query;
    if (!error) {
      return data || [];
    }

    // Fallback defensivo si PostgREST tiene caché de esquema desactualizada para el join con usuarios
    console.warn('Reintentando consulta de Kárdex sin embed de usuarios:', error.message);
    let fallbackQuery = supabase
      .from('movimientos_inventario')
      .select('*, productos(nombre, sku)')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (productoId) {
      fallbackQuery = fallbackQuery.eq('producto_id', productoId);
    }

    const { data: fallbackData, error: fbErr } = await fallbackQuery;
    if (fbErr) throw fbErr;

    const rows = fallbackData || [];
    const userIds = Array.from(new Set(rows.map((r) => r.usuario_id).filter(Boolean)));
    if (userIds.length > 0) {
      const { data: usersData } = await supabase
        .from('usuarios')
        .select('id, nombre_completo')
        .in('id', userIds);
      const userMap = {};
      (usersData || []).forEach((u) => {
        userMap[u.id] = u;
      });
      return rows.map((r) => ({
        ...r,
        usuarios: r.usuario_id && userMap[r.usuario_id] ? { nombre_completo: userMap[r.usuario_id].nombre_completo } : null,
      }));
    }

    return rows;
  } catch (err) {
    console.warn('Error fetching movimientos inventario:', err);
    return [];
  }
}
