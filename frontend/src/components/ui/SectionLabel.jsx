import React from 'react';

export function SectionLabel({ children, style = {}, className = '' }) {
  return (
    <div
      className={`section-label ${className}`}
      style={{
        fontSize: '11px',
        fontWeight: 600,
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        color: 'var(--ink-muted)',
        marginBottom: '6px',
        ...style
      }}
    >
      {children}
    </div>
  );
}
