export default function Banner({ type = 'error', message, onClose }) {
  if (!message) return null;
  const cls = type === 'success' ? 'alert-success banner' : 'alert-error banner';
  return (
    <div className={cls} role="alert">
      <span>{message}</span>
      {onClose && (
        <button type="button" className="banner-close" onClick={onClose} aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  );
}
