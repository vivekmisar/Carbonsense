import React from 'react';

export function Select({
  label,
  value,
  onChange,
  options = [],
  placeholder = 'Select option...',
  disabled = false,
  error,
  style = {},
  className = ''
}) {
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', gap: '4px', ...style }}>
      {label && (
        <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {label}
        </label>
      )}
      <select
        value={value}
        onChange={onChange}
        disabled={disabled}
        className={className}
        style={{
          fontFamily: 'inherit',
          fontSize: '13px',
          color: value ? 'var(--ink)' : 'var(--ink-muted)',
          backgroundColor: 'var(--surface)',
          border: `1px solid ${error ? 'var(--status-positive)' : 'var(--border)'}`,
          borderRadius: 'var(--radius-sm)',
          padding: '6px 10px',
          cursor: disabled ? 'not-allowed' : 'pointer',
          outline: 'none'
        }}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => {
          const val = typeof opt === 'object' ? opt.value : opt;
          const lbl = typeof opt === 'object' ? opt.label : opt;
          return (
            <option key={val} value={val}>
              {lbl}
            </option>
          );
        })}
      </select>
      {error && <span style={{ fontSize: '11px', color: 'var(--status-positive)' }}>{error}</span>}
    </div>
  );
}
