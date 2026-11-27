import React from 'react';

export function Skeleton({ width = '100%', height = '16px', borderRadius = 'var(--radius-sm)', style = {} }) {
  return (
    <div
      style={{
        width,
        height,
        borderRadius,
        backgroundColor: 'var(--border-subtle)',
        animation: 'pulse 1.5s ease-in-out infinite',
        ...style
      }}
    />
  );
}

export function SkeletonTable({ rows = 5, columns = 4 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <Skeleton height="32px" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} height="24px" />
      ))}
    </div>
  );
}
