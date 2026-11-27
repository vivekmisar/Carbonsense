import React, { useEffect, useState } from 'react';
import { Card } from './Card.jsx';
import { formatNumber } from '../../utils/formatters.js';

export function KpiCard({
  label,
  value,
  unit,
  numericValue,
  delta,
  deltaType = 'neutral', // 'positive', 'negative', 'neutral'
  deltaLabel,
  sparkline,
  helpText,
  decimals = 0
}) {
  const [displayValue, setDisplayValue] = useState(0);

  // Count-up animation once on load if numericValue is provided
  useEffect(() => {
    if (typeof numericValue !== 'number' || isNaN(numericValue)) {
      return;
    }

    let start = 0;
    const end = numericValue;
    const duration = 650; // ms
    const startTime = performance.now();

    function update(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // easeOutExpo
      const factor = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const current = start + (end - start) * factor;
      setDisplayValue(current);

      if (progress < 1) {
        requestAnimationFrame(update);
      } else {
        setDisplayValue(end);
      }
    }

    requestAnimationFrame(update);
  }, [numericValue]);

  const renderedValue = typeof numericValue === 'number'
    ? formatNumber(displayValue, decimals)
    : value;

  const deltaColors = {
    positive: { color: 'var(--status-positive)', bg: 'var(--status-positive-bg)' },
    negative: { color: 'var(--status-negative)', bg: 'var(--status-negative-bg)' },
    neutral: { color: 'var(--status-neutral)', bg: 'var(--status-neutral-bg)' }
  }[deltaType] || { color: 'var(--ink-muted)', bg: 'var(--surface-subtle)' };

  return (
    <Card padding="14px 16px">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: 'var(--ink-muted)'
          }}
        >
          {label}
        </span>
        {sparkline && <div>{sparkline}</div>}
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
        <span
          className="mono"
          style={{
            fontSize: '24px',
            fontWeight: 600,
            letterSpacing: '-0.02em',
            color: 'var(--ink)'
          }}
        >
          {renderedValue}
        </span>
        {unit && (
          <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--ink-muted)' }}>
            {unit}
          </span>
        )}
      </div>

      {(delta !== undefined || helpText) && (
        <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px' }}>
          {delta !== undefined && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '1px 6px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: deltaColors.bg,
                color: deltaColors.color,
                fontWeight: 600
              }}
            >
              {delta}
            </span>
          )}
          {deltaLabel && <span style={{ color: 'var(--ink-muted)' }}>{deltaLabel}</span>}
          {helpText && <span style={{ color: 'var(--ink-subtle)' }}>{helpText}</span>}
        </div>
      )}
    </Card>
  );
}
