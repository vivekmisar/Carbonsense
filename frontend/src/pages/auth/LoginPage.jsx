import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LogIn, Key, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { DEFAULT_ADMIN_CREDENTIALS, METHODOLOGY_DISCLOSURE } from '../../utils/constants.js';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const from = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please provide both email and password.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const fillAdminCredentials = () => {
    setEmail(DEFAULT_ADMIN_CREDENTIALS.email);
    setPassword(DEFAULT_ADMIN_CREDENTIALS.password);
    setError('');
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        backgroundColor: 'var(--bg)',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '920px',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          backgroundColor: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          overflow: 'hidden'
        }}
      >
        {/* Left Column: Product Statement & Methodology Notes */}
        <div
          style={{
            padding: '40px',
            backgroundColor: 'var(--surface-subtle)',
            borderRight: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <span
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '2px',
                  backgroundColor: 'var(--accent)'
                }}
              />
              <span style={{ fontSize: '18px', fontWeight: 700, color: 'var(--ink)' }}>
                CarbonSense
              </span>
            </div>

            <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--ink)', marginBottom: '12px', lineHeight: 1.3 }}>
              Industrial Carbon Accounting & Compliance Intelligence
            </h2>

            <p style={{ fontSize: '13px', color: 'var(--ink-muted)', marginBottom: '24px', lineHeight: 1.5 }}>
              Decision-support system evaluating monthly industrial facility emissions, sector benchmarks, IsolationForest anomaly detection, and prioritized decarbonization recommendations.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12px', color: 'var(--ink)' }}>
                <CheckCircle2 size={16} color="var(--accent)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>Multi-source emission accounting (Electricity, Diesel, Coal, LPG)</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12px', color: 'var(--ink)' }}>
                <CheckCircle2 size={16} color="var(--accent)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>Per-industry IsolationForest & z-score severity classification</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12px', color: 'var(--accent)' }} >
                <CheckCircle2 size={16} color="var(--accent)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>Sector median compliance categorization (Positive, Neutral, Negative)</span>
              </div>
            </div>
          </div>

          <div
            style={{
              paddingTop: '20px',
              borderTop: '1px solid var(--border)',
              fontSize: '11px',
              color: 'var(--ink-muted)',
              lineHeight: 1.4
            }}
          >
            {METHODOLOGY_DISCLOSURE}
          </div>
        </div>

        {/* Right Column: Login Form */}
        <div style={{ padding: '40px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ marginBottom: '24px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--ink)' }}>Sign In</h3>
            <p style={{ fontSize: '13px', color: 'var(--ink-muted)', marginTop: '4px' }}>
              Enter your credentials to access the analytical dashboard
            </p>
          </div>

          {error && (
            <div
              style={{
                padding: '10px 12px',
                backgroundColor: 'var(--status-positive-bg)',
                border: '1px solid var(--status-positive-border)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--status-positive)',
                fontSize: '12px',
                marginBottom: '16px'
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--ink-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@carbonsense.local"
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--ink-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{ width: '100%' }}
              />
            </div>

            <Button
              type="submit"
              loading={loading}
              icon={<LogIn size={14} />}
              style={{ width: '100%', marginTop: '6px' }}
            >
              Sign In
            </Button>
          </form>

          {/* Seeded Admin Quick Fill */}
          <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border-subtle)' }}>
            <button
              type="button"
              onClick={fillAdminCredentials}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '6px',
                backgroundColor: 'var(--surface-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                fontSize: '12px',
                color: 'var(--ink-muted)',
                cursor: 'pointer'
              }}
            >
              <Key size={12} color="var(--accent)" />
              <span>Use Seeded Admin (admin@carbonsense.local)</span>
            </button>
          </div>

          <div style={{ marginTop: '18px', textAlign: 'center', fontSize: '12px', color: 'var(--ink-muted)' }}>
            Need an account?{' '}
            <Link to="/register" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              Create an account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
