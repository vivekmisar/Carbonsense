import React from 'react';

export function Card({ children, className = '', style = {}, title, subtitle, action, padding = '16px' }) {
  return (
    <div
      className={`card ${className}`}
      style={{
        backgroundColor: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        boxShadow: '0 1px 2px rgba(22, 36, 27, 0.035)',
        ...style
      }}
    >
      {(title || action) && (
        <div
          style={{
            padding: '17px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px'
          }}
        >
          <div>
            {title && (
              <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>{title}</h3>
            )}
            {subtitle && (
              <p style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '2px' }}>{subtitle}</p>
            )}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      <div style={{ padding }}>{children}</div>
    </div>
  );
}
