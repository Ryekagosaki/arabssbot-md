import React from 'react';
import Label from './Label';
import Input from './Input';

export function FormField({ label, htmlFor, error, children, className = '', ...inputProps }) {
  return (
    <div className={`space-y-1 ${className}`}>
      {label && <Label htmlFor={htmlFor}>{label}</Label>}
      {children ? (
        children
      ) : (
        <Input
          id={htmlFor}
          aria-describedby={error ? `${htmlFor}-error` : undefined}
          {...inputProps}
        />
      )}
      {error && (
        <span id={`${htmlFor}-error`} className="text-xs font-bold text-hot" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export default FormField;
