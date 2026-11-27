import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Home } from 'lucide-react';
import { Card } from '../components/ui/Card.jsx';
import { Button } from '../components/ui/Button.jsx';

export function NotFoundPage() {
  return (
    <div style={{ maxWidth: '500px', margin: '60px auto', textAlign: 'center' }}>
      <Card padding="40px 24px">
        <AlertCircle size={36} color="var(--ink-muted)" style={{ marginBottom: '12px' }} />
        <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--ink)', marginBottom: '8px' }}>
          Page Not Found (404)
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--ink-muted)', marginBottom: '24px' }}>
          The requested analytical view does not exist or has moved.
        </p>
        <Link to="/">
          <Button icon={<Home size={14} />}>Back to Dashboard</Button>
        </Link>
      </Card>
    </div>
  );
}
