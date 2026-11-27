import React from 'react';
import { SEVERITY_COLORS } from '../../utils/colors.js';

export function SeverityChip({ severity = 'Low', size = 'medium' }) {
  const conf = SEVERITY_COLORS[severity] || SEVERITY_COLORS.Low;
  const isSmall = size === 'small';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: isSmall ? '1px 5px' : '2px 7px',
        fontSize: isSmall ? '10px' : '11px',
        fontWeight: 600,
        borderRadius: 'var(--radius-sm)',
        backgroundColor: conf.bg,
        color: conf.color,
        border: `1px solid ${conf.border || conf.color}`,
        whiteSpace: 'nowrap'
      }}
    >
      {conf.badge}
    </span>
  );
}
