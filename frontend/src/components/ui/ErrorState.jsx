import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Card } from './Card.jsx';
import { Button } from './Button.jsx';

export function ErrorState({
  title = 'Failed to load data',
  message = 'An unexpected error occurred while communicating with the service.',
  onRetry
}) {
  return (
    <Card padding="32px 20px" style={{ borderColor: 'var(--status-positive-border)', backgroundColor: 'var(--status-positive-bg)' }}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          maxWidth: '420px',
          margin: '0 auto'
        }}
      >
        <AlertCircle size={28} color="var(--status-positive)" style={{ marginBottom: '10px' }} />
        <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--status-positive)', marginBottom: '4px' }}>
          {title}
        </h4>
        <p style={{ fontSize: '12px', color: 'var(--ink)', marginBottom: onRetry ? '16px' : 0 }}>
          {message}
        </p>
        {onRetry && (
          <Button
            size="sm"
            variant="outline"
            onClick={onRetry}
            icon={<RefreshCw size={12} />}
            style={{ borderColor: 'var(--status-positive)', color: 'var(--status-positive)' }}
          >
            Retry Request
          </Button>
        )}
      </div>
    </Card>
  );
}
