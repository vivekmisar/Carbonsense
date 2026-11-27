import React from 'react';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  onClick,
  icon,
  style = {},
  className = ''
}) {
  const isSm = size === 'sm';

  const baseStyles = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    fontFamily: 'inherit',
    fontWeight: 500,
    fontSize: isSm ? '12px' : '13px',
    padding: isSm ? '4px 10px' : '7px 14px',
    borderRadius: 'var(--radius-sm)',
    border: '1px solid transparent',
    cursor: disabled || loading ? 'not-allowed' : 'pointer',
    opacity: disabled || loading ? 0.6 : 1,
    transition: 'all 150ms ease',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    ...style
  };

  const variantStyles = {
    primary: {
      backgroundColor: 'var(--accent)',
      color: '#FFFFFF',
      borderColor: 'var(--accent)'
    },
    secondary: {
      backgroundColor: 'var(--surface-subtle)',
      color: 'var(--ink)',
      borderColor: 'var(--border)'
    },
    outline: {
      backgroundColor: 'transparent',
      color: 'var(--accent)',
      borderColor: 'var(--border)'
    },
    ghost: {
      backgroundColor: 'transparent',
      color: 'var(--ink-muted)',
      borderColor: 'transparent'
    },
    danger: {
      backgroundColor: 'var(--status-positive)',
      color: '#FFFFFF',
      borderColor: 'var(--status-positive)'
    }
  }[variant] || {};

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`btn ${className}`}
      style={{
        ...baseStyles,
        ...variantStyles
      }}
    >
      {loading ? (
        <span
          style={{
            width: '12px',
            height: '12px',
            border: '2px solid currentColor',
            borderTopColor: 'transparent',
            borderRadius: '50%',
            animation: 'spin 600ms linear infinite',
            display: 'inline-block'
          }}
        />
      ) : (
        icon && <span style={{ display: 'inline-flex' }}>{icon}</span>
      )}
      {children}
    </button>
  );
}
