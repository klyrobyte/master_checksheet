import React, { useState, useRef, useEffect } from 'react';
import { RiCloseLine, RiZoomInLine, RiZoomOutLine, RiDownloadLine } from 'react-icons/ri';

export default function PdfViewerModal({ pdfUrl, fileName, onClose }) {
  const [scale, setScale] = useState(1);
  const containerRef = useRef(null);
  
  // Pinch-to-zoom via touch events
  const lastDist = useRef(null);
  
  function handleTouchMove(e) {
    if (e.touches.length !== 2) return;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (lastDist.current !== null) {
      const delta = dist - lastDist.current;
      setScale(prev => Math.min(Math.max(prev + delta * 0.005, 0.5), 4));
    }
    lastDist.current = dist;
  }
  
  function handleTouchEnd() { lastDist.current = null; }
  
  // Click-to-zoom (tap to zoom in, double tap to reset)
  const tapTimer = useRef(null);
  function handleClick() {
    if (tapTimer.current) {
      clearTimeout(tapTimer.current);
      tapTimer.current = null;
      setScale(1); // double tap = reset
    } else {
      tapTimer.current = setTimeout(() => {
        tapTimer.current = null;
        setScale(prev => prev < 2 ? prev + 0.25 : 1); // single tap = zoom in cycle
      }, 250);
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(0,0,0,0.85)',
      display: 'flex', flexDirection: 'column',
    }}>
      {/* Toolbar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 16px', background: '#1F2937', color: '#fff', flexShrink: 0,
      }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>{fileName || 'Dokumen PDF'}</span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button onClick={() => setScale(s => Math.max(s - 0.25, 0.5))} style={btnStyle} title="Zoom Out">
            <RiZoomOutLine />
          </button>
          <span style={{ fontSize: 12, minWidth: 40, textAlign: 'center' }}>{Math.round(scale * 100)}%</span>
          <button onClick={() => setScale(s => Math.min(s + 0.25, 4))} style={btnStyle} title="Zoom In">
            <RiZoomInLine />
          </button>
          <a href={pdfUrl} download={fileName} style={{ ...btnStyle, textDecoration: 'none' }} title="Download">
            <RiDownloadLine />
          </a>
          <button onClick={onClose} style={btnStyle} title="Tutup">
            <RiCloseLine />
          </button>
        </div>
      </div>
      
      {/* PDF Container */}
      <div
        ref={containerRef}
        style={{ flex: 1, overflow: 'auto', display: 'flex', justifyContent: 'center', padding: 16 }}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleClick}
      >
        <iframe
          src={pdfUrl}
          style={{
            width: `${Math.max(600, 600 * scale)}px`,
            height: `${Math.max(800, 800 * scale)}px`,
            border: 'none',
            borderRadius: 4,
            transformOrigin: 'top center',
            transition: 'width 0.1s, height 0.1s',
          }}
          title="PDF Viewer"
        />
      </div>
    </div>
  );
}

const btnStyle = {
  background: 'rgba(255,255,255,0.1)',
  border: 'none',
  borderRadius: 6,
  color: '#fff',
  cursor: 'pointer',
  padding: '6px 8px',
  fontSize: 16,
  display: 'flex',
  alignItems: 'center',
};
