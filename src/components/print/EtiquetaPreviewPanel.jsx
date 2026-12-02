import BarcodeSvg from './BarcodeSvg';
import { HiOutlinePrinter } from 'react-icons/hi2';

export default function EtiquetaPreviewPanel({
  medida,
  incluirEmpresa,
  empresa,
  productoPreview,
  totalEtiquetas,
  onPrint,
  onClose,
}) {
  return (
    <div
      style={{
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'rgba(0,0,0,0.15)',
      }}
    >
      <div style={{ width: '100%', textAlign: 'center' }}>
        <span
          style={{
            fontSize: '0.8rem',
            fontWeight: 'bold',
            textTransform: 'uppercase',
            color: '#94a3b8',
            letterSpacing: '1px',
          }}
        >
          Vista Previa de Etiqueta
        </span>
        <p style={{ fontSize: '0.75rem', color: '#64748b', margin: '2px 0 16px 0' }}>
          Formato {medida.label}
        </p>

        <div
          style={{
            background: '#ffffff',
            color: '#000000',
            width: '240px',
            height: '144px',
            borderRadius: '4px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.5), 0 0 0 1px rgba(0,0,0,0.1)',
            margin: '0 auto',
            padding: '8px 10px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxSizing: 'border-box',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          {incluirEmpresa && (
            <div
              style={{
                fontSize: '8px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                color: '#444',
                lineHeight: 1,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                width: '100%',
                textAlign: 'center',
              }}
            >
              {empresa.nombre || 'ARLUC STORE'}
            </div>
          )}

          <div
            style={{
              fontSize: '9.5px',
              fontWeight: 800,
              lineHeight: 1.15,
              textTransform: 'uppercase',
              color: '#000',
              textAlign: 'center',
              width: '100%',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {productoPreview ? productoPreview.nombre : 'NOMBRE DEL PRODUCTO'}
          </div>

          <div
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              margin: '2px 0',
            }}
          >
            <BarcodeSvg
              value={productoPreview ? productoPreview.sku : 'ARLUC-0001'}
              width={medida.barWidth}
              height={medida.barHeight}
              fontSize={medida.fontSize}
            />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'center',
              gap: '2px',
              lineHeight: 1,
              width: '100%',
            }}
          >
            <span style={{ fontSize: '13px', fontWeight: 800, color: '#000' }}>$</span>
            <span style={{ fontSize: '20px', fontWeight: 900, color: '#000', letterSpacing: '-0.5px' }}>
              {productoPreview ? Number(productoPreview.precio_usd || 0).toFixed(2) : '0.00'}
            </span>
          </div>
        </div>

        <div style={{ marginTop: '14px', fontSize: '0.8rem', color: '#94a3b8' }}>
          Total a imprimir:{' '}
          <strong style={{ color: '#60a5fa', fontSize: '1.05rem' }}>{totalEtiquetas}</strong> etiquetas
        </div>
      </div>

      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          marginTop: '20px',
        }}
      >
        <button
          type="button"
          className="btn btn--primary"
          onClick={onPrint}
          disabled={totalEtiquetas === 0}
          style={{
            width: '100%',
            justifyContent: 'center',
            padding: '12px',
            fontSize: '0.95rem',
            fontWeight: 'bold',
            minHeight: '44px',
          }}
        >
          <HiOutlinePrinter style={{ fontSize: '1.2rem' }} />
          Imprimir {totalEtiquetas} {totalEtiquetas === 1 ? 'Etiqueta' : 'Etiquetas'}
        </button>

        <button
          type="button"
          className="btn btn--ghost"
          onClick={onClose}
          style={{ width: '100%', justifyContent: 'center', color: '#94a3b8', minHeight: '44px' }}
        >
          Cerrar
        </button>
      </div>
    </div>
  );
}
