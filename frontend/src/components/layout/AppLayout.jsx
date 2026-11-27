import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar.jsx';
import { TopBar } from './TopBar.jsx';
import { GlobalFilterBar } from './GlobalFilterBar.jsx';

export function AppLayout({ project }) {
  const location = useLocation();

  // Hide global filters on admin data page, quick calculator, and methodology
  const hideFilters = ['/data', '/setup', '/calculator', '/methodology', '/model-evaluation'].some((path) => location.pathname.endsWith(path)) || location.pathname === '/' || location.pathname === '/projects';

  return (
    <div style={{ display: 'flex', minHeight: '100vh', width: '100%', backgroundColor: 'var(--bg)' }}>
      {/* Sidebar */}
      <Sidebar />

      {/* Main content column */}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
        <TopBar project={project} />
        <GlobalFilterBar showFilters={!hideFilters} />

        <main className="app-main" style={{ flex: 1 }}>
          <Outlet />
        </main>

      </div>
    </div>
  );
}
