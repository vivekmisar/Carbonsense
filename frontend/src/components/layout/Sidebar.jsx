import React from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { LayoutDashboard, Building2, AlertTriangle, ShieldCheck, Zap, BarChart3, Calculator, Database, FileText, FolderKanban, ChevronLeft } from 'lucide-react';

export function Sidebar() {
  const { projectId } = useParams();
  const base = projectId ? `/projects/${projectId}` : '';
  const items = projectId ? [
    { to: '/projects', label: 'All projects', icon: <FolderKanban size={16} />, end: true },
    { to: `${base}/dashboard`, label: 'Dashboard', icon: <LayoutDashboard size={16} /> },
    { to: `${base}/industries`, label: 'Facilities', icon: <Building2 size={16} /> },
    { to: `${base}/anomalies`, label: 'Anomalies', icon: <AlertTriangle size={16} /> },
    { to: `${base}/compliance`, label: 'Compliance', icon: <ShieldCheck size={16} /> },
    { to: `${base}/recommendations`, label: 'Recommendations', icon: <Zap size={16} /> },
    { to: `${base}/model-evaluation`, label: 'Model Evaluation', icon: <BarChart3 size={16} /> },
    { to: `${base}/calculator`, label: 'Quick Calculator', icon: <Calculator size={16} /> },
    { to: `${base}/data`, label: 'Dataset & analysis', icon: <Database size={16} /> },
    { to: `${base}/methodology`, label: 'Methodology & Factors', icon: <FileText size={16} /> }
  ] : [{ to: '/', label: 'Projects', icon: <FolderKanban size={16} />, end: true }];

  return <aside className="app-sidebar" style={{ width: 'var(--sidebar-width)', backgroundColor: 'var(--surface)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', minHeight: '100vh', position: 'sticky', top: 0, zIndex: 10, flexShrink: 0 }}>
    <div className="sidebar-brand" style={{ padding: '19px 20px', borderBottom: '1px solid var(--border-subtle)' }}><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--accent)' }} /><strong className="brand-title" style={{ fontSize: 15, color: 'var(--ink)' }}>CarbonSense</strong></div><p className="brand-meta" style={{ fontSize: 11, color: 'var(--ink-muted)', margin: '5px 0 0 18px' }}>{projectId ? 'Project workspace' : 'Industrial Accounting'}</p></div>
    <nav style={{ padding: '12px 10px', flex: 1 }}><div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>{items.map((item) => <NavLink key={item.to} to={item.to} end={item.end} style={({ isActive }) => ({ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', fontSize: 13, fontWeight: isActive ? 600 : 500, color: isActive ? 'var(--accent)' : 'var(--ink)', background: isActive ? 'var(--accent-light)' : 'transparent', borderRadius: 'var(--radius-sm)', textDecoration: 'none' })}><span style={{ display: 'inline-flex' }}>{item.icon}</span><span className="nav-label">{item.label}</span></NavLink>)}</div></nav>
    {projectId && <div className="sidebar-footer" style={{ padding: 14, borderTop: '1px solid var(--border-subtle)' }}><NavLink to={`${base}/setup`} style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--ink-muted)', fontSize: 12, textDecoration: 'none' }}><ChevronLeft size={14} /><span className="sidebar-project-link-text">Change dataset</span></NavLink></div>}
  </aside>;
}
