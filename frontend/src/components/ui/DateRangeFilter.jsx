import React from 'react';

export function DateRangeFilter({ from, to, onChange, min = '2021-01', max = '2023-12' }) {
  const handleFromChange = (e) => {
    onChange({ from: e.target.value, to });
  };

  const handleToChange = (e) => {
    onChange({ from, to: e.target.value });
  };

  const setPreset = (start, end) => {
    onChange({ from: start, to: end });
  };

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ fontSize: '11px', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
          From
        </span>
        <input
          type="month"
          value={from || ''}
          min={min}
          max={to || max}
          onChange={handleFromChange}
          style={{ fontSize: '12px', padding: '4px 8px' }}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ fontSize: '11px', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
          To
        </span>
        <input
          type="month"
          value={to || ''}
          min={from || min}
          max={max}
          onChange={handleToChange}
          style={{ fontSize: '12px', padding: '4px 8px' }}
        />
      </div>

      <div style={{ display: 'flex', gap: '4px' }}>
        <button
          type="button"
          onClick={() => setPreset('2021-01', '2023-12')}
          style={{
            fontSize: '11px',
            padding: '3px 7px',
            background: !from && !to ? 'var(--surface-subtle)' : 'transparent',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            color: 'var(--ink-muted)'
          }}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setPreset('2023-01', '2023-12')}
          style={{
            fontSize: '11px',
            padding: '3px 7px',
            background: from === '2023-01' && to === '2023-12' ? 'var(--surface-subtle)' : 'transparent',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            color: 'var(--ink-muted)'
          }}
        >
          2023
        </button>
      </div>
    </div>
  );
}
