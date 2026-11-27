import React from 'react';
import { Inbox } from 'lucide-react';
import { Card } from './Card.jsx';

export function EmptyState({
  title = 'No data available',
  description = 'There are no records matching the selected criteria.',
  icon = <Inbox size={28} color="var(--ink-muted)" />,
  action
}) {
  return (
    <Card padding="40px 20px">
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          maxWidth: '380px',
          margin: '0 auto'
        }}
      >
        <div style={{ marginBottom: '12px' }}>{icon}</div>
        <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
          {title}
        </h4>
        <p style={{ fontSize: '12px', color: 'var(--ink-muted)', marginBottom: action ? '16px' : 0 }}>
          {description}
        </p>
        {action && <div>{action}</div>}
      </div>
    </Card>
  );
}
