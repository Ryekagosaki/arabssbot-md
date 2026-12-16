'use client';

export function ErrorState({ title = 'Terjadi kesalahan', message, onRetry, retryLabel = 'Coba lagi', className = '' }) {
  return (
    <div
      role="alert"
      className={`error-state border-2 border-hot bg-hot/10 text-ink shadow-[4px_4px_0_0_var(--hot)] ${className}`}
    >
      <div className="flex items-start gap-3">
        <svg className="w-5 h-5 flex-shrink-0 text-hot" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <div>
          <h3 className="font-display text-sm font-bold uppercase tracking-wide text-hot">{title}</h3>
          {message && <p className="text-sm text-ink mt-0.5">{message}</p>}
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="brutal-btn font-display text-xs uppercase tracking-wide mt-3"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}

export default ErrorState;
