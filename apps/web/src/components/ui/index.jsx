import React from 'react';
import Link from 'next/link';
import Dynamic from 'next/dynamic';
import Label from './Label';
import Input from './Input';
import FormField from './FormField';

const variants = {
  primary: 'border-white bg-neon text-void shadow-brutal-white',
  secondary: 'border-white/70 bg-surface text-white shadow-brutal-cyan',
  ghost: 'border-transparent bg-transparent text-zinc-200 shadow-none hover:border-electric hover:text-electric',
  danger: 'border-white bg-hot text-void shadow-brutal-white hover:bg-[#b91c1c]',
  hot: 'border-hot bg-hot/15 text-hot shadow-none hover:bg-hot hover:text-void'
};

export function BrutalLink({ href, children, variant = 'primary', className = '', asChild, ...rest }) {
  const baseClass = `brutal-btn font-display text-sm uppercase tracking-wide ${variants[variant]} ${className}`.trim();

  if (asChild) {
    const child = React.Children.only(children);
    const childClass = child.props?.className ?? '';
    return React.cloneElement(child, {
      className: `${baseClass} ${childClass}`.trim(),
      ...rest,
    });
  }

  return (
    <Link href={href} className={baseClass} {...rest}>
      {children}
    </Link>
  );
}

function extractText(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (typeof node === 'object' && node.props) {
    return extractText(node.props.children);
  }
  return '';
}

export function BrutalButton({ children, variant = 'primary', className = '', type = 'button', disabled, onClick, asChild, ...rest }) {
  const baseClass = `brutal-btn font-display text-sm uppercase tracking-wide ${variants[variant]} ${className}`.trim();
  const hasVisibleText = extractText(children).trim().length > 0;
  const ariaLabel = rest['aria-label'];

  if (asChild) {
    const child = React.Children.only(children);
    const childClass = child.props?.className ?? '';
    return React.cloneElement(child, {
      className: `${baseClass} ${childClass}`.trim(),
      ...rest,
      onClick,
      disabled,
      type,
      ...(!hasVisibleText && ariaLabel ? { 'aria-label': ariaLabel } : {}),
    });
  }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={baseClass}
      {...rest}
      {...(!hasVisibleText && ariaLabel ? { 'aria-label': ariaLabel } : {})}
    >
      {children}
    </button>
  );
}

export function GlassPanel({ children, className = '', style, ...rest }) {
  return (
    <div
      data-glass
      className={`glass-brutal ${className}`}
      style={style}
      {...rest}
    >
      {children}
    </div>
  );
}

export function StatusBadge({ tone = 'neon', children, className = '' }) {
  const tones = {
    neon: 'border-neon bg-neon/15 text-neon',
    electric: 'border-electric bg-electric/15 text-electric',
    hot: 'border-hot bg-hot/15 text-hot',
    muted: 'border-white/25 bg-white/5 text-zinc-300'
  };
  return (
    <span className={`brutal-kicker inline-flex items-center gap-1.5 rounded-brutal border-2 px-2 py-1 ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function TerminalWindow({ label = 'TERMINAL', status = 'CONNECTED', children, className = '', style, ...rest }) {
  return (
    <div data-glass className={`glass-brutal overflow-hidden ${className}`} style={style} {...rest}>
      <div className="flex items-center justify-between border-b-2 border-white/15 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 border-2 border-hot bg-hot" />
          <span className="h-2.5 w-2.5 border-2 border-electric bg-electric" />
          <span className="h-2.5 w-2.5 border-2 border-neon bg-neon" />
          <span className="brutal-kicker ml-2 text-electric">{label}</span>
        </div>
        <span className="brutal-kicker text-zinc-400">{status}</span>
      </div>
      <div className="p-5 font-mono text-sm">
        {children}
      </div>
    </div>
  );
}

export { Label } from './Label';
export { Input } from './Input';
export { FormField } from './FormField';
export { LoadingSkeleton } from './LoadingSkeleton';

const DeepScrollStage = Dynamic(() => import('../DeepScrollStage'), { ssr: false });
export { DeepScrollStage };

export function TerminalCard({ label = 'TERMINAL', status = 'CONNECTED', pairingCode = 'A8K2-9P4M', loadedCommands = 499, children, className = '', style }) {
  return (
    <TerminalWindow label={label} status={status} className={className} style={style}>
      {children ? (
        children
      ) : (
        <>
          <div className="terminal-row"><span>Kode</span><b className="terminal-code">{pairingCode}</b></div>
          <div className="terminal-row"><span>Status</span><b className="terminal-ok">{status}</b></div>
          <div className="terminal-row"><span>Command</span><b>{loadedCommands} termuat</b></div>
        </>
      )}
    </TerminalWindow>
  );
}
