import React from 'react';

export function Label({ htmlFor, children, className = '', ...rest }) {
  return (
    <label
      htmlFor={htmlFor}
      className={`mb-1 block text-xs font-bold uppercase text-zinc-400 ${className}`}
      {...rest}
    >
      {children}
    </label>
  );
}

export default Label;
