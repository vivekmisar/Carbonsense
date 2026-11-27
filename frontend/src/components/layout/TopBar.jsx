import React from 'react';
import { LogOut, User, Activity } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFilters } from '../../context/FilterContext.jsx';
import { Button } from '../ui/Button.jsx';

export function TopBar({ project }) {
  const { user, logout } = useAuth();
  const { meta } = useFilters();

  const latestRun = meta?.latest_run;
  const contamination = typeof latestRun?.contamination_used === 'number'
    ? latestRun.contamination_used.toFixed(3)
    : (latestRun?.contamination_used ?? '—');

  const rowCount = latestRun?.row_count ?? meta?.total_records ?? 0;

  return (
    <header className="app-topbar"
      style={{
        height: 'var(--topbar-height)',
        backgroundColor: 'var(--surface)',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px',
        position: 'sticky',
        top: 0,
        zIndex: 9
      }}
    >
      {/* Keep dataset status inside a project workspace; the Projects home stays uncluttered. */}
      {project && <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '3px 9px',
            backgroundColor: 'var(--surface-subtle)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            fontSize: '11px',
            color: 'var(--ink)'
          }}
        >
          <Activity size={12} color="var(--accent)" />
          <span style={{ fontWeight: 600 }}>{project?.name ? `${project.name} - Latest Run:` : 'Projects'} </span>
          <span className="mono" style={{ color: 'var(--ink-muted)' }}>
            {project ? (latestRun ? `${contamination} (${rowCount} records)` : 'Analysis pending') : 'Create a workspace to begin'}
          </span>
        </div>
      </div>}

      {/* Right: User profile & Logout */}
      <div className="app-topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '16px', marginLeft: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 11px', background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 999 }}>
          <div
            style={{
              width: '26px',
              height: '26px',
              borderRadius: '50%',
              backgroundColor: 'var(--surface-subtle)',
              border: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--ink)'
            }}
          >
            <User size={14} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)' }}>
              {user?.name || user?.email || 'User'}
            </span>
            <span
              style={{
                fontSize: '10px',
                color: user?.role === 'admin' ? 'var(--status-positive)' : 'var(--ink-muted)',
                fontWeight: 500,
                textTransform: 'uppercase'
              }}
            >
              {user?.role || 'user'}
            </span>
          </div>
        </div>

        <Button
          size="sm"
          variant="ghost"
          onClick={logout}
          icon={<LogOut size={13} />}
          style={{ padding: '7px 10px', color: 'var(--ink-muted)', borderRadius: 'var(--radius-sm)', marginLeft: 2 }}
        >
          Logout
        </Button>
      </div>
    </header>
  );
}
