import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { METODOS_PAGO } from '../utils/constants';

const STORAGE_KEY_CUENTAS = 'arluc_pos_cuentas';
const STORAGE_KEY_ACTIVA = 'arluc_pos_cuenta_activa';

export function createNewCuenta(num) {
  return {
    id: Date.now().toString() + '_' + Math.random().toString(36).substring(2, 6),
    numero: num,
    clienteSeleccionado: null,
    clienteSearch: '',
    carrito: [],
    metodosPago: [{ metodo: 'efectivo_usd', monto_usd: 0, monto_bs: 0, referencia: '' }],
  };
}

/**
 * Sincroniza el monto del método único de pago con el total actual del carrito y tasa.
 */
export function sincronizarMetodosConCarrito(carrito = [], metodosActuales = [], tasaHoy = null) {
  if (!Array.isArray(metodosActuales) || metodosActuales.length !== 1) {
    return metodosActuales;
  }
  const totalUSD = parseFloat(
    carrito.reduce((sum, item) => sum + parseFloat(item.subtotal || 0), 0).toFixed(2)
  );
  const tasa = tasaHoy ? parseFloat(tasaHoy.tasa_usd_bs) : 0;
  const metodoConfig = METODOS_PAGO.find((m) => m.id === metodosActuales[0].metodo);
  const nuevoBs = metodoConfig?.enBs && tasa > 0 ? parseFloat((totalUSD * tasa).toFixed(2)) : 0;

  if (metodosActuales[0].monto_usd === totalUSD && metodosActuales[0].monto_bs === nuevoBs) {
    return metodosActuales;
  }

  return [
    {
      ...metodosActuales[0],
      monto_usd: totalUSD,
      monto_bs: nuevoBs,
    },
  ];
}

export function usePOSCuentas(tasaHoy) {
  const [cuentas, setCuentas] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CUENTAS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((c) => ({
            ...c,
            metodosPago:
              Array.isArray(c.metodosPago) && c.metodosPago.length > 0
                ? c.metodosPago
                : [{ metodo: 'efectivo_usd', monto_usd: 0, monto_bs: 0, referencia: '' }],
            carrito: Array.isArray(c.carrito) ? c.carrito : [],
          }));
        }
      }
    } catch (err) {
      console.error('Error loading saved cuentas:', err);
    }
    return [createNewCuenta(1)];
  });

  const [cuentaActivaId, setCuentaActivaId] = useState(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_KEY_ACTIVA);
      if (savedId) return savedId;
    } catch (err) {
      console.warn('Error reading active account id:', err);
    }
    return cuentas[0]?.id || '1';
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CUENTAS, JSON.stringify(cuentas));
      localStorage.setItem(STORAGE_KEY_ACTIVA, cuentaActivaId);
    } catch (err) {
      console.warn('Error persisting POS accounts:', err);
    }
  }, [cuentas, cuentaActivaId]);

  const cuentaActiva = cuentas.find((c) => c.id === cuentaActivaId) || cuentas[0] || createNewCuenta(1);

  const updateCuentaActiva = useCallback(
    (updater) => {
      setCuentas((prev) =>
        prev.map((c) => {
          if (c.id === cuentaActiva.id) {
            return typeof updater === 'function' ? updater(c) : { ...c, ...updater };
          }
          return c;
        })
      );
    },
    [cuentaActiva.id]
  );

  const setCarrito = useCallback(
    (newCarritoOrUpdater) => {
      updateCuentaActiva((c) => {
        const nextCarrito =
          typeof newCarritoOrUpdater === 'function'
            ? newCarritoOrUpdater(c.carrito || [])
            : newCarritoOrUpdater;
        return {
          ...c,
          carrito: nextCarrito,
          metodosPago: sincronizarMetodosConCarrito(nextCarrito, c.metodosPago || [], tasaHoy),
        };
      });
    },
    [updateCuentaActiva, tasaHoy]
  );

  const setClienteSeleccionado = useCallback(
    (newCliente) => {
      updateCuentaActiva({ clienteSeleccionado: newCliente });
    },
    [updateCuentaActiva]
  );

  const setClienteSearch = useCallback(
    (newSearch) => {
      updateCuentaActiva({ clienteSearch: newSearch });
    },
    [updateCuentaActiva]
  );

  const setMetodosPago = useCallback(
    (newMetodosOrUpdater) => {
      updateCuentaActiva((c) => ({
        ...c,
        metodosPago:
          typeof newMetodosOrUpdater === 'function'
            ? newMetodosOrUpdater(c.metodosPago || [])
            : newMetodosOrUpdater,
      }));
    },
    [updateCuentaActiva]
  );

  const sincronizarTasaEnCuentas = useCallback((nuevaTasa) => {
    setCuentas((prev) =>
      prev.map((c) => ({
        ...c,
        metodosPago: sincronizarMetodosConCarrito(c.carrito || [], c.metodosPago || [], nuevaTasa),
      }))
    );
  }, []);

  function agregarNuevaCuenta() {
    const num = cuentas.length + 1;
    const nueva = createNewCuenta(num);
    setCuentas((prev) => [...prev, nueva]);
    setCuentaActivaId(nueva.id);
    toast.success(`Abierta Cuenta #${num}`);
  }

  function cerrarCuenta(idToClose, e) {
    if (e) e.stopPropagation();
    const c = cuentas.find((item) => item.id === idToClose);
    if (!c) return;

    if (c.carrito && c.carrito.length > 0) {
      if (!window.confirm(`La cuenta tiene ${c.carrito.length} productos en el carrito. ¿Seguro que deseas cerrarla?`)) {
        return;
      }
    }

    if (cuentas.length <= 1) {
      const reset = createNewCuenta(1);
      setCuentas([reset]);
      setCuentaActivaId(reset.id);
      return;
    }

    const remaining = cuentas.filter((item) => item.id !== idToClose);
    setCuentas(remaining);
    if (cuentaActivaId === idToClose) {
      setCuentaActivaId(remaining[0].id);
    }
  }

  function limpiarCajaActual() {
    if ((cuentaActiva?.carrito || []).length === 0 && !cuentaActiva?.clienteSeleccionado) {
      toast('Esta cuenta ya está vacía', { icon: 'ℹ️' });
      return false;
    }

    if (!window.confirm('¿Deseas limpiar todos los productos y cliente de esta cuenta?')) {
      return false;
    }

    updateCuentaActiva({
      clienteSeleccionado: null,
      clienteSearch: '',
      carrito: [],
      metodosPago: [{ metodo: 'efectivo_usd', monto_usd: 0, monto_bs: 0, referencia: '' }],
    });
    toast.success('Caja limpiada correctamente');
    return true;
  }

  function finalizarCuentaActiva() {
    if (cuentas.length > 1) {
      const remaining = cuentas.filter((c) => c.id !== cuentaActiva.id);
      setCuentas(remaining);
      setCuentaActivaId(remaining[0].id);
    } else {
      const reset = createNewCuenta(1);
      setCuentas([reset]);
      setCuentaActivaId(reset.id);
    }
  }

  return {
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
  };
}
