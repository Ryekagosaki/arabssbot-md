import React from 'react';
import { Info } from 'lucide-react';
import { BrutalButton } from './index';

export function EmptyState({
  icon = <Info className="h-10 w-10 text-zinc-500" />,
  title = 'Tidak ada data ditemukan',
  description = 'Belum ada konten yang tersedia di halaman ini.',
  action,
  className = '',
  ariaLabel = 'Status area kosong'
}) {
  return (
    <div
      role="status"
      aria-label={ariaLabel}
      className={`flex flex-col items-center justify-center gap-4 text-center px-6 py-12 ${className}`}
    >
      <div className="flex items-center justify-center">{icon}</div>
      <h3 className="text-xl font-bold text-white">{title}</h3>
      <p className="max-w-sm text-zinc-400 leading-relaxed">{description}</p>
      {action && (
        <BrutalButton
          onClick={action.onClick}
          variant={action.variant || 'primary'}
          className={action.className}
        >
          {action.label}
        </BrutalButton>
      )}
    </div>
  );
}
