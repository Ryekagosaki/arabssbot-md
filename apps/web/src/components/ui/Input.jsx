import React from 'react';

export function Input({ id, 'aria-describedby': ariaDescribedby, className = '', ...rest }) {
  return (
    <input
      id={id}
      aria-describedby={ariaDescribedby}
      className={`w-full rounded-brutal border-2 border-white/20 bg-void px-3.5 py-2.5 text-sm text-white focus:border-neon focus:outline-none ${className}`}
      {...rest}
    />
  );
}

export default Input;
