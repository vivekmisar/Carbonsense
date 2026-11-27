import React from 'react';
import { STATUS_COLORS } from '../../utils/colors.js';

export function StatusChip({ status, showThreshold = false, size = 'medium' }) {
  const conf = STATUS_COLORS[status] || {
    color: 'var(--ink-muted)',
    bg: 'var(--surface-subtle)',
    border: 'var(--border)',
    label: status || 'Unknown'
  };

  const isSmall = size === 'small';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: isSmall ? '1px 6px' : '2px 8px',
        fontSize: isSmall ? '10px' : '11px',
        fontWeight: 600,
        borderRadius: 'var(--radius-sm)',
        backgroundColor: conf.bg,
        color: conf.color,
        border: `1px solid ${conf.border || conf.color}`,
        whiteSpace: 'nowrap'
      }}
    >
      <span
        style={{
          width: '5px',
          height: '5px',
          borderRadius: '50%',
          backgroundColor: conf.color
        }}
      />
      {showThreshold ? conf.label : status}
    </span>
  );
}
