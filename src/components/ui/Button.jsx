import './Button.css';

export default function Button({
  children, onClick, variant = 'primary', size = 'md',
  type = 'button', disabled = false, icon, fullWidth = false, ...props
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`btn btn-${variant} btn-${size} ${fullWidth ? 'btn-full' : ''}`}
      {...props}
    >
      {icon && <span className="btn-icon">{icon}</span>}
      {children}
    </button>
  );
}
