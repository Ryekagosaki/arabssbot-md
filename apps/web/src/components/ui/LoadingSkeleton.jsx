import React from 'react';

export function LoadingSkeleton({
  count = 3,
  height = 16,
  className = '',
  'aria-label': ariaLabel = 'Memuat konten',
  ...rest
}) {
  const bars = Array.from({ length: Math.max(0, count) }, (_, i) => (
    <div key={i} className="w-full bg-[var(--muted)] animate-pulse" style={{ height: `${height}px` }} />
  ));

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={ariaLabel}
      className={`flex flex-col gap-3 ${className}`}
      {...rest}
    >
      {bars}
    </div>
  );
}

export default LoadingSkeleton;
