export default function Badge({ children, variant = 'default', size = 'md' }) {
  const styles = {
    default: { background: 'var(--bg-dark)', color: 'var(--text-secondary)' },
    success: { background: 'var(--ok-light)', color: 'var(--ok-dark)' },
    danger: { background: 'var(--ng-light)', color: 'var(--ng-dark)' },
    warning: { background: 'var(--warning-light)', color: '#B45309' },
    info: { background: 'var(--accent-light)', color: 'var(--accent-hover)' },
    primary: { background: 'var(--primary)', color: '#fff' },
  };

  const sizes = {
    sm: { padding: '2px 8px', fontSize: '10px' },
    md: { padding: '4px 10px', fontSize: '11px' },
    lg: { padding: '5px 14px', fontSize: '13px' },
  };

  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      borderRadius: '999px',
      fontWeight: 600,
      letterSpacing: '0.3px',
      ...styles[variant],
      ...sizes[size],
    }}>
      {children}
    </span>
  );
}
