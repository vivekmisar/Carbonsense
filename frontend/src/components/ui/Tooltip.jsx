import React, { useState } from 'react';

export function Tooltip({ text, children }) {
  const [visible, setVisible] = useState(false);

  return (
    <span
      style={{ position: 'relative', display: 'inline-flex', cursor: 'help' }}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
    >
      {children}
      {visible && (
        <span
          style={{
            position: 'absolute',
            bottom: '100%',
            left: '50%',
            transform: 'translateX(-50%)',
            marginBottom: '6px',
            padding: '4px 8px',
            backgroundColor: 'var(--ink)',
            color: '#FFFFFF',
            fontSize: '11px',
            fontWeight: 400,
            borderRadius: 'var(--radius-sm)',
            whiteSpace: 'nowrap',
            zIndex: 100,
            pointerEvents: 'none'
          }}
        >
          {text}
        </span>
      )}
    </span>
  );
}
