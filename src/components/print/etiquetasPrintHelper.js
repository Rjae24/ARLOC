export const MEDIDAS_ETIQUETA = {
  '50x30': { label: '50 x 30 mm (Estándar Góndola)', width: '50mm', height: '30mm', barWidth: 1.3, barHeight: 30, fontSize: 10 },
  '40x25': { label: '40 x 25 mm (Compacta)', width: '40mm', height: '25mm', barWidth: 1.1, barHeight: 22, fontSize: 9 },
  '58x40': { label: '58 x 40 mm (Grande / Detallada)', width: '58mm', height: '40mm', barWidth: 1.5, barHeight: 38, fontSize: 11 },
};

/**
 * Imprime etiquetas de código de barras en un iframe oculto usando JsBarcode.
 */
export function imprimirEtiquetasIframe({ listaEtiquetas, tipoPapel, medida, incluirEmpresa, empresa }) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();

  const isRollo = tipoPapel === 'rollo';

  const etiquetasHtml = listaEtiquetas
    .map((prod) => {
      const precioFormatted = Number(prod.precio_usd || 0).toFixed(2);
      const codigoSku = prod.sku || '000000';

      return `
        <div class="barcode-label ${isRollo ? 'barcode-label--rollo' : 'barcode-label--hoja'}">
          ${incluirEmpresa ? `<div class="label-company">${empresa.nombre || 'ARLUC'}</div>` : ''}
          <div class="label-product-name">${prod.nombre || 'PRODUCTO'}</div>
          <div class="label-barcode-container">
            <svg class="barcode-svg" data-sku="${codigoSku}"></svg>
          </div>
          <div class="label-price-row">
            <span class="label-currency">$</span>
            <span class="label-price-value">${precioFormatted}</span>
          </div>
        </div>
      `;
    })
    .join('');

  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Imprimir Códigos de Barra - ARLUC</title>
        <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"></script>
        <style>
          @page {
            margin: ${isRollo ? '0' : '8mm'};
            size: ${isRollo ? `${medida.width} ${medida.height}` : 'auto'};
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          body {
            margin: 0;
            padding: 0;
            background: #fff;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #000;
          }
          ${isRollo ? `
            .labels-wrapper { margin: 0; padding: 0; }
            .barcode-label--rollo {
              width: ${medida.width};
              height: ${medida.height};
              max-width: ${medida.width};
              max-height: ${medida.height};
              padding: 1.5mm 2mm;
              page-break-after: always;
              page-break-inside: avoid;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              align-items: center;
              overflow: hidden;
              box-sizing: border-box;
              text-align: center;
            }
          ` : `
            .labels-wrapper {
              display: flex;
              flex-wrap: wrap;
              gap: 3mm;
              padding: 2mm;
            }
            .barcode-label--hoja {
              width: ${medida.width};
              height: ${medida.height};
              border: 1px dashed #ccc;
              padding: 1.5mm 2mm;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              align-items: center;
              overflow: hidden;
              box-sizing: border-box;
              text-align: center;
              page-break-inside: avoid;
            }
          `}
          .label-company {
            font-size: 7pt;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            line-height: 1;
            color: #333;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            width: 100%;
          }
          .label-product-name {
            font-size: 7.5pt;
            font-weight: 800;
            line-height: 1.15;
            text-transform: uppercase;
            color: #000;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
            width: 100%;
            margin: 1px 0;
          }
          .label-barcode-container {
            width: 100%;
            display: flex;
            justify-content: center;
            align-items: center;
            margin: 0 auto;
          }
          .label-barcode-container svg { max-width: 95%; height: auto; }
          .label-price-row {
            display: flex;
            align-items: baseline;
            justify-content: center;
            gap: 2px;
            line-height: 1;
            margin-top: 1px;
          }
          .label-currency { font-size: 10pt; font-weight: 800; }
          .label-price-value { font-size: 15pt; font-weight: 900; letter-spacing: -0.5px; }
        </style>
      </head>
      <body>
        <div class="labels-wrapper">
          ${etiquetasHtml}
        </div>
        <script>
          window.onload = function() {
            const svgs = document.querySelectorAll('.barcode-svg');
            svgs.forEach(svg => {
              const sku = svg.getAttribute('data-sku') || '000000';
              try {
                JsBarcode(svg, sku, {
                  format: 'CODE128',
                  width: ${medida.barWidth},
                  height: ${medida.barHeight},
                  displayValue: true,
                  fontSize: ${medida.fontSize},
                  font: 'monospace',
                  textMargin: 1,
                  margin: 0,
                  lineColor: '#000'
                });
              } catch(e) {
                console.error(e);
              }
            });
            setTimeout(function() {
              window.focus();
              window.print();
            }, 300);
          };
        </script>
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
  }, 4000);
}
