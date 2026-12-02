import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { METODOS_PAGO } from '../utils/constants';
import { formatTasa, formatUSD } from '../utils/formatters';
import toast from 'react-hot-toast';
import { fetchTasaBCV } from '../services/bcvService';
import { mergeClienteCredito } from '../services/cuentasCobrarService';
import { parseProductoMeta } from '../utils/productoMetaUtils';
import { enriquecerProductosParaPOS } from '../services/posInventoryBridgeService';
import {
  calcularResumenPagosPOS,
  validarMetodosPagoPOS,
  procesarEmisionFacturaPOS,
} from '../services/posCheckoutService';
import { usePOSCuentas } from '../hooks/usePOSCuentas';
import { HiOutlineArrowPath } from 'react-icons/hi2';

import POSCuentasBar from '../components/pos/POSCuentasBar';
import POSClientSection from '../components/pos/POSClientSection';
import POSProductSection from '../components/pos/POSProductSection';
import POSCartSection from '../components/pos/POSCartSection';
import POSPaymentSection from '../components/pos/POSPaymentSection';
import POSInvoiceSuccess from '../components/pos/POSInvoiceSuccess';

export default function POS() {
  const { profile } = useAuth();
  const [tasaHoy, setTasaHoy] = useState(null);

  const {
    cuentas,
    cuentaActiva,
    setCuentaActivaId,
    setCarrito,
    setClienteSeleccionado,
    setClienteSearch,
    setMetodosPago,
    sincronizarTasaEnCuentas,
    agregarNuevaCuenta,
    cerrarCuenta,
    limpiarCajaActual,
    finalizarCuentaActiva,
  } = usePOSCuentas(tasaHoy);

  const carrito = cuentaActiva?.carrito || [];
  const clienteSeleccionado = cuentaActiva?.clienteSeleccionado || null;
  const clienteSearch = cuentaActiva?.clienteSearch || '';
  const metodosPago = cuentaActiva?.metodosPago || [];

  const [clienteResults, setClienteResults] = useState([]);
  const [showNuevoCliente, setShowNuevoCliente] = useState(false);
  const [nuevoCliente, setNuevoCliente] = useState({ nombre: '', documento_identidad: '', telefono: '' });

  const [productoSearch, setProductoSearch] = useState('');
  const [productoResults, setProductoResults] = useState([]);

  const [facturaEmitida, setFacturaEmitida] = useState(null);
  const [showTicket, setShowTicket] = useState(false);
  const [loading, setLoading] = useState(false);
  const productoSearchRef = useRef(null);

  async function loadTasaHoy() {
    const { data } = await supabase
      .from('tasas_cambio')
      .select('*')
      .order('fecha_registro', { ascending: false })
      .limit(1)
      .maybeSingle();
    setTasaHoy(data);
    if (data) {
      sincronizarTasaEnCuentas(data);
    }
  }

  useEffect(() => {
    loadTasaHoy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function sincronizarBCV() {
    try {
      toast.loading('Consultando API BCV...', { id: 'bcv-sync' });
      const bcv = await fetchTasaBCV();
      if (!bcv.tasa_usd) throw new Error('No se obtuvo tasa');
      const valor = parseFloat(bcv.tasa_usd.toFixed(2));
      const hoy = new Date().toISOString().split('T')[0];

      const { data: existing } = await supabase
        .from('tasas_cambio')
        .select('id')
        .eq('fecha_registro', hoy)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('tasas_cambio')
          .update({ tasa_usd_bs: valor, registrado_por: profile?.id })
          .eq('id', existing.id);
      } else {
        await supabase
          .from('tasas_cambio')
          .insert({ tasa_usd_bs: valor, fecha_registro: hoy, registrado_por: profile?.id });
      }
      await loadTasaHoy();
      toast.success(`Tasa BCV actualizada: Bs ${valor.toFixed(2)}`, { id: 'bcv-sync' });
    } catch (err) {
      toast.error(`Error al sincronizar BCV: ${err.message}`, { id: 'bcv-sync' });
    }
  }

  async function searchClientes(query) {
    setClienteSearch(query);
    if (query.length < 2) {
      setClienteResults([]);
      return;
    }
    const { data } = await supabase
      .from('clientes')
      .select('*')
      .or(`nombre.ilike.%${query}%,documento_identidad.ilike.%${query}%`)
      .limit(5);
    setClienteResults((data || []).map(mergeClienteCredito));
  }

  async function crearCliente(e) {
    e.preventDefault();
    if (!nuevoCliente.nombre || !nuevoCliente.documento_identidad) {
      toast.error('Nombre y documento son obligatorios');
      return;
    }
    try {
      const { data, error } = await supabase.from('clientes').insert(nuevoCliente).select().single();
      if (error) throw error;
      setClienteSeleccionado(mergeClienteCredito(data));
      setShowNuevoCliente(false);
      setNuevoCliente({ nombre: '', documento_identidad: '', telefono: '' });
      toast.success('Cliente creado');
    } catch (error) {
      toast.error(error.message);
    }
  }

  async function searchProductos(query) {
    setProductoSearch(query);
    if (query.length < 2) {
      setProductoResults([]);
      return;
    }
    const { data } = await supabase
      .from('productos')
      .select('*')
      .eq('activo', true)
      .or(`nombre.ilike.%${query}%,sku.ilike.%${query}%`)
      .limit(20);

    const disponibles = await enriquecerProductosParaPOS(data || []);
    setProductoResults(disponibles.slice(0, 10));
  }

  function agregarAlCarrito(producto) {
    const meta = parseProductoMeta(producto);
    const esPeso = meta.unidad === 'kg';
    const delta = esPeso ? 1.0 : 1;
    const stockMaximo = Number(producto.stock_efectivo ?? producto.stock ?? 0);
    const existente = carrito.find((item) => item.producto_id === producto.id);

    if (existente) {
      if (existente.cantidad + delta > stockMaximo) {
        toast.error(`Stock insuficiente. Disponible: ${stockMaximo}`);
        return;
      }
      const nuevaCant = parseFloat((existente.cantidad + delta).toFixed(3));
      setCarrito(
        carrito.map((item) =>
          item.producto_id === producto.id
            ? {
                ...item,
                stock_disponible: stockMaximo,
                cantidad: nuevaCant,
                subtotal: parseFloat((nuevaCant * item.precio_unitario).toFixed(2)),
              }
            : item
        )
      );
    } else {
      setCarrito([
        ...carrito,
        {
          producto_id: producto.id,
          producto_nombre: producto.nombre,
          precio_unitario: parseFloat(producto.precio_usd),
          cantidad: esPeso ? 1.0 : 1,
          subtotal: parseFloat(producto.precio_usd),
          stock_disponible: stockMaximo,
          unidad: meta.unidad,
          esDetallado: meta.esDetallado,
          esComboDetallado: meta.esComboDetallado,
        },
      ]);
    }
    setProductoSearch('');
    setProductoResults([]);
    productoSearchRef.current?.focus();
  }

  function actualizarCantidad(productoId, nuevaCantidad) {
    const item = carrito.find((i) => i.producto_id === productoId);
    if (!item) return;
    const esPeso = item.unidad === 'kg';
    const minVal = esPeso ? 0.001 : 1;
    if (nuevaCantidad < minVal) return;
    if (nuevaCantidad > item.stock_disponible) {
      toast.error(`Stock insuficiente. Disponible: ${item.stock_disponible}`);
      return;
    }
    const cantFinal = esPeso ? parseFloat(Number(nuevaCantidad).toFixed(3)) : parseInt(nuevaCantidad, 10);
    setCarrito(
      carrito.map((i) =>
        i.producto_id === productoId
          ? { ...i, cantidad: cantFinal, subtotal: parseFloat((cantFinal * i.precio_unitario).toFixed(2)) }
          : i
      )
    );
  }

  function quitarDelCarrito(productoId) {
    setCarrito(carrito.filter((i) => i.producto_id !== productoId));
  }

  function handleLimpiarCaja() {
    if (limpiarCajaActual()) {
      setProductoSearch('');
      setProductoResults([]);
      setClienteResults([]);
    }
  }

  const totalUSD = carrito.reduce((sum, item) => sum + item.subtotal, 0);
  const {
    tasa,
    totalBs,
    tieneCashea,
    totalPagadoEnTienda,
    restante,
    tieneCredito,
    montoCredito,
  } = calcularResumenPagosPOS(metodosPago, totalUSD, tasaHoy);

  function agregarMetodoPago(metodoId = '') {
    const metodoConfig = METODOS_PAGO.find((m) => m.id === metodoId);
    const otherPayments = metodosPago.reduce((sum, mp) => sum + parseFloat(mp.monto_usd || 0), 0);
    const pend = Math.max(0, parseFloat((totalUSD - otherPayments).toFixed(2)));
    const defaultMontoUSD = metodoConfig?.isCashea ? parseFloat((pend * 0.4).toFixed(2)) : pend;
    const montoBs = metodoConfig?.enBs && tasa > 0 ? parseFloat((defaultMontoUSD * tasa).toFixed(2)) : 0;

    setMetodosPago([
      ...metodosPago,
      {
        metodo: metodoId,
        monto_usd: defaultMontoUSD,
        monto_bs: montoBs,
        referencia: '',
        zelle_email: '',
        zelle_titular: '',
        cashea_inicial_usd: defaultMontoUSD,
        cashea_inicial_bs: montoBs,
      },
    ]);
  }

  function actualizarMetodoPago(index, field, value) {
    const updated = [...metodosPago];
    const item = { ...updated[index] };

    if (field === 'metodo') {
      item.metodo = value;
      const metodoConfig = METODOS_PAGO.find((m) => m.id === value);
      const otherPayments = updated
        .filter((_, i) => i !== index)
        .reduce((sum, mp) => sum + parseFloat(mp.monto_usd || 0), 0);
      const pend = Math.max(0, parseFloat((totalUSD - otherPayments).toFixed(2)));

      if (metodoConfig?.isCashea) {
        item.monto_usd = parseFloat((pend * 0.4).toFixed(2));
      } else if (!item.monto_usd || item.monto_usd === 0) {
        item.monto_usd = pend;
      }

      item.monto_bs = metodoConfig?.enBs && tasa > 0 ? parseFloat((item.monto_usd * tasa).toFixed(2)) : 0;
    } else if (field === 'monto_usd') {
      const numVal = parseFloat(value) || 0;
      item.monto_usd = value === '' ? '' : numVal;
      const metodoConfig = METODOS_PAGO.find((m) => m.id === item.metodo);
      if (metodoConfig?.enBs && tasa > 0) {
        item.monto_bs = parseFloat((numVal * tasa).toFixed(2));
      }
    } else if (field === 'monto_bs') {
      const numBs = parseFloat(value) || 0;
      item.monto_bs = value === '' ? '' : numBs;
      if (tasa > 0) {
        item.monto_usd = parseFloat((numBs / tasa).toFixed(2));
      }
    } else {
      item[field] = value;
    }

    updated[index] = item;
    setMetodosPago(updated);
  }

  function quitarMetodoPago(index) {
    setMetodosPago(metodosPago.filter((_, i) => i !== index));
  }

  async function emitirFactura() {
    if (carrito.length === 0) {
      toast.error('Agregue productos al carrito');
      return;
    }
    if (!tasaHoy) {
      toast.error('No hay tasa de cambio registrada');
      return;
    }
    if (tieneCredito && !clienteSeleccionado) {
      toast.error('Para ventas a crédito debe seleccionar un cliente');
      return;
    }
    if (tieneCredito && clienteSeleccionado) {
      if (!clienteSeleccionado.credito_activo) {
        toast.error(`El cliente "${clienteSeleccionado.nombre}" no tiene crédito activo. Contacte al administrador.`);
        return;
      }
      const limiteCredito = parseFloat(clienteSeleccionado.linea_credito || 0);
      if (limiteCredito > 0 && montoCredito > limiteCredito) {
        const moneda = clienteSeleccionado.moneda_credito || 'usd';
        const limiteStr = moneda === 'usd' ? formatUSD(limiteCredito) : `Bs ${limiteCredito.toLocaleString('es-VE', { minimumFractionDigits: 2 })}`;
        const continuar = window.confirm(
          `⚠️ Límite de crédito superado\n\nCliente: ${clienteSeleccionado.nombre}\nLímite disponible: ${limiteStr}\nMonto a crédito: ${formatUSD(montoCredito)}\n\n¿Desea continuar de todas formas?`
        );
        if (!continuar) return;
      }
    }
    if (restante > 0.01) {
      toast.error(`Faltan ${formatUSD(restante)} por pagar`);
      return;
    }

    const errorPago = validarMetodosPagoPOS(metodosPago);
    if (errorPago) {
      toast.error(errorPago);
      return;
    }

    setLoading(true);
    try {
      const { factura, numData, metodosStorage } = await procesarEmisionFacturaPOS({
        carrito,
        clienteSeleccionado,
        profile,
        tasaHoy,
        totalUSD,
        totalBs,
        metodosPago,
        tieneCashea,
        totalPagadoEnTienda,
        onAutoUnboxToast: (msg) => toast(msg, { icon: '📦', duration: 4000 }),
      });

      setFacturaEmitida({
        ...factura,
        cliente: clienteSeleccionado || null,
        detalles: carrito,
        tasa: tasaHoy,
        vendedor: profile,
        metodos_pago_detalle: metodosStorage,
      });

      toast.success(`Factura ${numData} emitida correctamente`);
      finalizarCuentaActiva();
    } catch (error) {
      toast.error(error.message || 'Error al emitir factura');
    } finally {
      setLoading(false);
    }
  }

  function nuevaVenta() {
    setFacturaEmitida(null);
    setShowTicket(false);
  }

  if (facturaEmitida) {
    return (
      <POSInvoiceSuccess
        facturaEmitida={facturaEmitida}
        showTicket={showTicket}
        onShowTicket={() => setShowTicket(true)}
        onCloseTicket={() => setShowTicket(false)}
        onNuevaVenta={nuevaVenta}
      />
    );
  }

  return (
    <div className="page pos-page">
      <div className="page__header">
        <div>
          <h1 className="page__title">Caja</h1>
          <p className="page__subtitle">Atención y facturación simultánea a clientes</p>
        </div>
        {tasaHoy ? (
          <div className="pos-tasa" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>
              Tasa BCV: <strong>Bs {formatTasa(tasaHoy.tasa_usd_bs)}</strong>
            </span>
            <button className="btn btn--ghost btn--xs" onClick={sincronizarBCV} title="Actualizar tasa desde BCV">
              <HiOutlineArrowPath />
            </button>
          </div>
        ) : (
          <div className="pos-tasa pos-tasa--warning" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span>⚠️ Sin tasa de cambio</span>
            <button className="btn btn--primary btn--xs" onClick={sincronizarBCV}>
              <HiOutlineArrowPath /> Cargar Tasa BCV
            </button>
          </div>
        )}
      </div>

      <POSCuentasBar
        cuentas={cuentas}
        cuentaActivaId={cuentaActiva.id}
        onSelectCuenta={setCuentaActivaId}
        onAgregarCuenta={agregarNuevaCuenta}
        onCerrarCuenta={cerrarCuenta}
      />

      <div className="pos-layout">
        <div className="pos-products">
          <POSClientSection
            clienteSeleccionado={clienteSeleccionado}
            clienteSearch={clienteSearch}
            clienteResults={clienteResults}
            showNuevoCliente={showNuevoCliente}
            nuevoCliente={nuevoCliente}
            onSearchChange={searchClientes}
            onSelectCliente={(c) => {
              setClienteSeleccionado(c);
              setClienteSearch('');
              setClienteResults([]);
            }}
            onClearCliente={() => {
              setClienteSeleccionado(null);
              setClienteSearch('');
            }}
            onOpenNuevoCliente={() => setShowNuevoCliente(true)}
            onCloseNuevoCliente={() => setShowNuevoCliente(false)}
            onNuevoClienteChange={setNuevoCliente}
            onCrearCliente={crearCliente}
          />

          <POSProductSection
            productoSearchRef={productoSearchRef}
            productoSearch={productoSearch}
            productoResults={productoResults}
            tasaHoy={tasaHoy}
            onSearchChange={searchProductos}
            onSelectProducto={agregarAlCarrito}
          />

          <POSCartSection
            carrito={carrito}
            tasaHoy={tasaHoy}
            clienteSeleccionado={clienteSeleccionado}
            onActualizarCantidad={actualizarCantidad}
            onQuitarDelCarrito={quitarDelCarrito}
            onLimpiarCaja={handleLimpiarCaja}
          />
        </div>

        <POSPaymentSection
          totalUSD={totalUSD}
          totalBs={totalBs}
          tasaHoy={tasaHoy}
          carrito={carrito}
          clienteSeleccionado={clienteSeleccionado}
          metodosPago={metodosPago}
          loading={loading}
          tieneCredito={tieneCredito}
          montoCredito={montoCredito}
          totalPagadoEnTienda={totalPagadoEnTienda}
          restante={restante}
          onAgregarMetodoPago={agregarMetodoPago}
          onActualizarMetodoPago={actualizarMetodoPago}
          onQuitarMetodoPago={quitarMetodoPago}
          onEmitirFactura={emitirFactura}
          onLimpiarCaja={handleLimpiarCaja}
        />
      </div>
    </div>
  );
}
