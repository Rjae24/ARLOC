import { useState, useMemo } from 'react';
import { getEmpresaConfig } from '../../utils/constants';
import { MEDIDAS_ETIQUETA, imprimirEtiquetasIframe } from './etiquetasPrintHelper';
import EtiquetaPreviewPanel from './EtiquetaPreviewPanel';
import {
  HiOutlineXMark,
  HiOutlineMagnifyingGlass,
  HiOutlineTag,
} from 'react-icons/hi2';

export default function ModalImprimirEtiquetas({ productos = [], productoInicial = null, onClose }) {
  const empresa = getEmpresaConfig();

  const [cantidades, setCantidades] = useState(() => {
    const init = {};
    if (productoInicial) {
      init[productoInicial.id] = 1;
    } else {
      productos.forEach((p) => {
        init[p.id] = 1;
      });
    }
    return init;
  });

  const [seleccionados, setSeleccionados] = useState(() => {
    const init = {};
    if (productoInicial) {
      init[productoInicial.id] = true;
    } else {
      productos.forEach((p) => {
        init[p.id] = true;
      });
    }
    return init;
  });

  const [busqueda, setBusqueda] = useState('');
  const [medidaSeleccionada, setMedidaSeleccionada] = useState('50x30');
  const [incluirEmpresa, setIncluirEmpresa] = useState(true);
  const [tipoPapel, setTipoPapel] = useState('rollo');

  const medida = MEDIDAS_ETIQUETA[medidaSeleccionada];

  const productosFiltrados = useMemo(() => {
    if (!busqueda.trim()) return productos;
    const q = busqueda.toLowerCase();
    return productos.filter(
      (p) => p.nombre?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q)
    );
  }, [productos, busqueda]);

  const totalEtiquetas = useMemo(() => {
    return Object.entries(seleccionados).reduce((total, [id, checked]) => {
      if (checked) {
        return total + (parseInt(cantidades[id], 10) || 0);
      }
      return total;
    }, 0);
  }, [seleccionados, cantidades]);

  const productoPreview = useMemo(() => {
    if (productoInicial && seleccionados[productoInicial.id]) return productoInicial;
    const primerId = Object.keys(seleccionados).find((id) => seleccionados[id] && (cantidades[id] || 0) > 0);
    return productos.find((p) => String(p.id) === String(primerId)) || productos[0] || null;
  }, [productoInicial, seleccionados, cantidades, productos]);

  const toggleSeleccionarTodos = (marcar) => {
    const nuevo = {};
    productosFiltrados.forEach((p) => {
      nuevo[p.id] = marcar;
    });
    setSeleccionados((prev) => ({ ...prev, ...nuevo }));
  };

  const aplicarCopiasATodos = (modo) => {
    const nuevasCant = { ...cantidades };
    productos.forEach((p) => {
      if (modo === 'uno') {
        nuevasCant[p.id] = 1;
      } else if (modo === 'stock') {
        nuevasCant[p.id] = Math.max(1, parseInt(p.stock, 10) || 1);
      }
    });
    setCantidades(nuevasCant);
  };

  const setCantidadProducto = (id, valor) => {
    const num = Math.max(0, parseInt(valor, 10) || 0);
    setCantidades((prev) => ({ ...prev, [id]: num }));
  };

  const handlePrint = () => {
    const listaEtiquetas = [];
    productos.forEach((p) => {
      if (seleccionados[p.id]) {
        const qty = parseInt(cantidades[p.id], 10) || 0;
        for (let i = 0; i < qty; i++) {
          listaEtiquetas.push(p);
        }
      }
    });

    if (listaEtiquetas.length === 0) {
      alert('Por favor selecciona al menos un producto con cantidad mayor a cero.');
      return;
    }

    imprimirEtiquetasIframe({ listaEtiquetas, tipoPapel, medida, incluirEmpresa, empresa });
  };

  return (
    <div className="ticket-overlay" style={{ zIndex: 1000 }}>
      <div
        className="card"
        style={{
          width: '95%',
          maxWidth: '1050px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden',
          backgroundColor: '#1e2029',
          color: '#fff',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
        }}
      >
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(255,255,255,0.03)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'rgba(59, 130, 246, 0.15)',
                color: '#60a5fa',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
              }}
            >
              <HiOutlineTag />
            </div>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 'bold', margin: 0 }}>
                Imprimir Códigos de Barra
              </h2>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: 0 }}>
                Etiquetas tipo góndola / estantería con código Code128 y precio en USD
              </p>
            </div>
          </div>
          <button
            className="btn btn--ghost btn--xs"
            onClick={onClose}
            style={{ color: '#94a3b8', fontSize: '1.2rem', padding: '6px', minWidth: '44px', minHeight: '44px' }}
          >
            <HiOutlineXMark />
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            flex: 1,
            overflow: 'auto',
          }}
        >
          <div
            style={{
              padding: '16px 20px',
              borderRight: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              overflowY: 'auto',
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '10px',
                background: 'rgba(0,0,0,0.2)',
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.05)',
              }}
            >
              <div>
                <label style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>
                  Tamaño de Etiqueta:
                </label>
                <select
                  className="select-dark"
                  value={medidaSeleccionada}
                  onChange={(e) => setMedidaSeleccionada(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '6px 2.25rem 6px 10px',
                    borderRadius: '6px',
                    backgroundColor: '#13151b',
                    border: '1px solid rgba(255,255,255,0.15)',
                    color: '#fff',
                    fontSize: '0.85rem',
                  }}
                >
                  {Object.entries(MEDIDAS_ETIQUETA).map(([key, val]) => (
                    <option key={key} value={key}>{val.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>
                  Modo de Impresora:
                </label>
                <select
                  className="select-dark"
                  value={tipoPapel}
                  onChange={(e) => setTipoPapel(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '6px 2.25rem 6px 10px',
                    borderRadius: '6px',
                    backgroundColor: '#13151b',
                    border: '1px solid rgba(255,255,255,0.15)',
                    color: '#fff',
                    fontSize: '0.85rem',
                  }}
                >
                  <option value="rollo">Rollo Térmico Adhesivo (1 por etiqueta)</option>
                  <option value="hoja">Hojas Adhesivas (Carta / A4)</option>
                </select>
              </div>

              <div style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                <input
                  type="checkbox"
                  id="chk-empresa"
                  checked={incluirEmpresa}
                  onChange={(e) => setIncluirEmpresa(e.target.checked)}
                  style={{ cursor: 'pointer' }}
                />
                <label htmlFor="chk-empresa" style={{ fontSize: '0.8rem', color: '#cbd5e1', cursor: 'pointer' }}>
                  Mostrar nombre de la empresa ({empresa.nombre}) en el encabezado
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="search-box" style={{ flex: 1, margin: 0 }}>
                <HiOutlineMagnifyingGlass className="search-box__icon" />
                <input
                  type="text"
                  placeholder="Filtrar por nombre o SKU..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  style={{ fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button type="button" className="btn btn--ghost btn--xs" onClick={() => toggleSeleccionarTodos(true)} style={{ fontSize: '0.75rem' }}>
                    Marcar Todos
                  </button>
                  <button type="button" className="btn btn--ghost btn--xs" onClick={() => toggleSeleccionarTodos(false)} style={{ fontSize: '0.75rem' }}>
                    Desmarcar
                  </button>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button type="button" className="btn btn--ghost btn--xs" onClick={() => aplicarCopiasATodos('uno')} style={{ fontSize: '0.75rem' }}>
                    1 copia c/u
                  </button>
                  <button type="button" className="btn btn--ghost btn--xs" onClick={() => aplicarCopiasATodos('stock')} style={{ fontSize: '0.75rem' }}>
                    Según Stock
                  </button>
                </div>
              </div>
            </div>

            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '6px',
                background: '#13151b',
                maxHeight: '340px',
              }}
            >
              <table className="table" style={{ fontSize: '0.8rem', width: '100%' }}>
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                    <th style={{ width: '36px', textAlign: 'center' }}></th>
                    <th>Producto</th>
                    <th>SKU</th>
                    <th>Precio</th>
                    <th style={{ width: '90px', textAlign: 'center' }}>Copias</th>
                  </tr>
                </thead>
                <tbody>
                  {productosFiltrados.map((p) => {
                    const isChecked = !!seleccionados[p.id];
                    const cant = cantidades[p.id] ?? 1;

                    return (
                      <tr key={p.id} style={{ background: isChecked ? 'rgba(59, 130, 246, 0.05)' : 'transparent' }}>
                        <td style={{ textAlign: 'center' }}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => setSeleccionados((prev) => ({ ...prev, [p.id]: e.target.checked }))}
                            style={{ cursor: 'pointer' }}
                          />
                        </td>
                        <td>
                          <div style={{ fontWeight: 'bold', color: isChecked ? '#fff' : '#94a3b8' }}>
                            {p.nombre}
                          </div>
                        </td>
                        <td>
                          <code style={{ fontSize: '0.75rem' }}>{p.sku}</code>
                        </td>
                        <td style={{ fontWeight: 'bold', color: '#10b981' }}>
                          ${Number(p.precio_usd || 0).toFixed(2)}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <input
                            type="number"
                            min="0"
                            max="999"
                            value={cant}
                            disabled={!isChecked}
                            onChange={(e) => setCantidadProducto(p.id, e.target.value)}
                            style={{
                              width: '60px',
                              padding: '2px 4px',
                              textAlign: 'center',
                              borderRadius: '4px',
                              border: '1px solid rgba(255,255,255,0.2)',
                              background: isChecked ? '#1e2029' : 'rgba(255,255,255,0.05)',
                              color: '#fff',
                              fontSize: '0.8rem',
                            }}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <EtiquetaPreviewPanel
            medida={medida}
            incluirEmpresa={incluirEmpresa}
            empresa={empresa}
            productoPreview={productoPreview}
            totalEtiquetas={totalEtiquetas}
            onPrint={handlePrint}
            onClose={onClose}
          />
        </div>
      </div>
    </div>
  );
}
