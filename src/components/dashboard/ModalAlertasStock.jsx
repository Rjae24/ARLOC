import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import toast from 'react-hot-toast';
import { formatUSD, formatBs } from '../../utils/formatters';
import { getEmpresaConfig } from '../../utils/constants';
import {
  HiOutlineExclamationTriangle,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowDownTray,
  HiOutlinePrinter,
  HiOutlineXMark,
  HiOutlineCube,
  HiOutlineShoppingBag,
} from 'react-icons/hi2';

export default function ModalAlertasStock({
  isOpen,
  onClose,
  productosStockBajo = [],
  tasaValor = 0,
}) {
  const navigate = useNavigate();
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos'); // 'todos' | 'agotados' | 'bajos'

  const agotadosCount = useMemo(
    () => productosStockBajo.filter((p) => Number(p.stock || 0) <= 0).length,
    [productosStockBajo]
  );
  const bajosCount = productosStockBajo.length - agotadosCount;

  const listaFiltrada = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return productosStockBajo
      .filter((p) => {
        const matchText =
          !q ||
          p.nombre?.toLowerCase().includes(q) ||
          p.sku?.toLowerCase().includes(q);
        const stock = Number(p.stock || 0);
        const matchEstado =
          filtroEstado === 'todos' ||
          (filtroEstado === 'agotados' && stock <= 0) ||
          (filtroEstado === 'bajos' && stock > 0);
        return matchText && matchEstado;
      })
      .sort((a, b) => Number(a.stock || 0) - Number(b.stock || 0));
  }, [productosStockBajo, busqueda, filtroEstado]);

  if (!isOpen) return null;

  function handleExportarExcel() {
    if (listaFiltrada.length === 0) {
      toast.error('No hay alertas para exportar con el filtro actual');
      return;
    }

    try {
      const fechaHoy = new Date().toISOString().split('T')[0];
      const tasa = Number(tasaValor || 0);

      const rows = listaFiltrada.map((p) => {
        const stock = Number(p.stock || 0);
        const minimo = Number(p.stock_minimo || 0);
        const deficit = Math.max(0, parseFloat((minimo - stock).toFixed(3)));
        const precioUsd = parseFloat(p.precio_usd || 0);
        const precioBs = tasa > 0 ? parseFloat((precioUsd * tasa).toFixed(2)) : 0;

        return {
          SKU: p.sku || '',
          Producto: p.nombre || '',
          'Stock Actual': stock,
          'Stock Mínimo': minimo,
          'Déficit / A Reponer': deficit,
          Estado: stock <= 0 ? 'AGOTADO' : 'STOCK BAJO',
          'Precio Venta USD': precioUsd,
          'Precio Venta Bs': precioBs,
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Alertas Stock');
      worksheet['!cols'] = [
        { wch: 15 },
        { wch: 36 },
        { wch: 14 },
        { wch: 14 },
        { wch: 18 },
        { wch: 14 },
        { wch: 16 },
        { wch: 16 },
      ];

      XLSX.writeFile(workbook, `Alertas_Stock_Bajo_ARLUC_${fechaHoy}.xlsx`);
      toast.success('Alertas de stock exportadas a Excel');
    } catch (err) {
      console.error('Error exportando alertas de stock:', err);
      toast.error('No se pudo exportar el archivo Excel');
    }
  }

  function handleImprimirPDF() {
    if (listaFiltrada.length === 0) {
      toast.error('No hay alertas para imprimir');
      return;
    }

    const empresa = getEmpresaConfig();
    const fecha = new Date().toLocaleString('es-VE');
    const filasHtml = listaFiltrada
      .map((p) => {
        const stock = Number(p.stock || 0);
        const minimo = Number(p.stock_minimo || 0);
        const deficit = Math.max(0, parseFloat((minimo - stock).toFixed(3)));
        return `
          <tr>
            <td><code>${p.sku || ''}</code></td>
            <td>${p.nombre || ''}</td>
            <td style="text-align:center;font-weight:bold;color:${stock <= 0 ? '#dc2626' : '#d97706'}">${stock}</td>
            <td style="text-align:center">${minimo}</td>
            <td style="text-align:center;font-weight:bold">${deficit}</td>
            <td style="text-align:center">${stock <= 0 ? 'AGOTADO' : 'STOCK BAJO'}</td>
          </tr>
        `;
      })
      .join('');

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Reporte de Stock Bajo - ${empresa.nombre}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; color: #111; }
            h1 { font-size: 18px; margin: 0 0 4px 0; }
            p { font-size: 12px; color: #555; margin: 0 0 14px 0; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #ddd; padding: 7px 8px; text-align: left; }
            th { background: #f3f4f6; }
          </style>
        </head>
        <body>
          <h1>${empresa.nombre} — Alertas de Stock Bajo / Reposición</h1>
          <p>Generado: ${fecha} · Total productos: ${listaFiltrada.length}</p>
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Producto</th>
                <th style="text-align:center">Actual</th>
                <th style="text-align:center">Mínimo</th>
                <th style="text-align:center">A Reponer</th>
                <th style="text-align:center">Estado</th>
              </tr>
            </thead>
            <tbody>${filasHtml}</tbody>
          </table>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    doc.close();
    setTimeout(() => {
      try {
        document.body.removeChild(iframe);
      } catch {
        // Ignored
      }
    }, 3000);
  }

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 400 }}>
      <div
        className="modal modal--lg"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '860px', width: '96%', maxHeight: '90dvh', display: 'flex', flexDirection: 'column' }}
      >
        <div className="modal__header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'rgba(245, 158, 11, 0.15)',
                color: '#F59E0B',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.3rem',
              }}
            >
              <HiOutlineExclamationTriangle />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Alertas de Stock Bajo y Agotados</h2>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {agotadosCount} agotado(s) · {bajosCount} por agotarse
              </p>
            </div>
          </div>
          <button type="button" className="modal__close" onClick={onClose} style={{ minWidth: '44px', minHeight: '44px' }}>
            <HiOutlineXMark />
          </button>
        </div>

        <div className="modal__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', overflow: 'hidden', flex: 1 }}>
          {/* Controles: búsqueda + filtros + exportación */}
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="search-box" style={{ flex: 1, minWidth: '210px', margin: 0 }}>
              <HiOutlineMagnifyingGlass className="search-box__icon" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar producto o SKU..."
                style={{ fontSize: '16px', minHeight: '44px' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn--xs ${filtroEstado === 'todos' ? 'btn--primary' : 'btn--secondary'}`}
                onClick={() => setFiltroEstado('todos')}
                style={{ minHeight: '44px' }}
              >
                Todos ({productosStockBajo.length})
              </button>
              <button
                type="button"
                className={`btn btn--xs ${filtroEstado === 'agotados' ? 'btn--primary' : 'btn--secondary'}`}
                onClick={() => setFiltroEstado('agotados')}
                style={{ minHeight: '44px' }}
              >
                Agotados ({agotadosCount})
              </button>
              <button
                type="button"
                className={`btn btn--xs ${filtroEstado === 'bajos' ? 'btn--primary' : 'btn--secondary'}`}
                onClick={() => setFiltroEstado('bajos')}
                style={{ minHeight: '44px' }}
              >
                Bajos ({bajosCount})
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={handleExportarExcel}
              style={{ minHeight: '44px', borderColor: '#10B981', color: '#10B981', fontWeight: 700 }}
            >
              <HiOutlineArrowDownTray /> Exportar Excel (.xlsx)
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={handleImprimirPDF}
              style={{ minHeight: '44px' }}
            >
              <HiOutlinePrinter /> Imprimir / PDF
            </button>
          </div>

          {/* Tabla con scroll interno */}
          <div className="table-responsive" style={{ overflowY: 'auto', flex: 1, maxHeight: '46vh', border: '1px solid var(--border)', borderRadius: '8px' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Stock</th>
                  <th>Mínimo</th>
                  <th>Déficit</th>
                  <th>Precio</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {listaFiltrada.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-secondary)' }}>
                      No hay productos que coincidan con el filtro.
                    </td>
                  </tr>
                ) : (
                  listaFiltrada.map((p) => {
                    const stock = Number(p.stock || 0);
                    const min = Number(p.stock_minimo || 0);
                    const deficit = Math.max(0, parseFloat((min - stock).toFixed(3)));
                    const precioUsd = parseFloat(p.precio_usd || 0);
                    return (
                      <tr key={p.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{p.nombre}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{p.sku}</div>
                        </td>
                        <td style={{ fontWeight: 700, color: stock <= 0 ? '#EF4444' : '#F59E0B' }}>{stock}</td>
                        <td>{min}</td>
                        <td style={{ fontWeight: 700 }}>{deficit}</td>
                        <td>
                          <div>{formatUSD(precioUsd)}</div>
                          {tasaValor > 0 && (
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                              {formatBs(precioUsd * tasaValor)}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`badge badge--${stock <= 0 ? 'danger' : 'warning'}`}>
                            {stock <= 0 ? 'Agotado' : 'Stock Bajo'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="modal__footer" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => {
                onClose();
                navigate('/inventario');
              }}
              style={{ minHeight: '44px' }}
            >
              <HiOutlineCube /> Ir a Inventario
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => {
                onClose();
                navigate('/ordenes-compra');
              }}
              style={{ minHeight: '44px' }}
            >
              <HiOutlineShoppingBag /> Crear Compra
            </button>
          </div>
          <button type="button" className="btn btn--primary" onClick={onClose} style={{ minHeight: '44px' }}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
