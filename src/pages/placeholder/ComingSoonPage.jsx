import React from 'react';
import { RiTimeLine } from 'react-icons/ri';

export default function ComingSoonPage() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      height: '80vh',
      textAlign: 'center',
      color: 'var(--text-muted)'
    }}>
      <RiTimeLine style={{ fontSize: 64, color: 'var(--accent)', marginBottom: 16 }} />
      <h2 style={{ color: 'var(--text)', marginBottom: 8 }}>Coming Soon</h2>
      <p>Halaman ini sedang dalam tahap pengembangan.</p>
    </div>
  );
}
