import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FolderKanban, UploadCloud, Play, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { projectsApi } from '../api/projects.js';
import { dataApi } from '../api/data.js';
import { analysisApi } from '../api/analysis.js';
import { useFilters } from '../context/FilterContext.jsx';
import { AppLayout } from '../components/layout/AppLayout.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';

export function ProjectLayout() {
  const { projectId } = useParams();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // The active project is the scope sent with every dataset request.
  if (localStorage.getItem('carbonsense_project_id') !== projectId) localStorage.setItem('carbonsense_project_id', projectId);
  useEffect(() => {
    let alive = true;
    projectsApi.get(projectId).then((r) => { if (alive) { setProject(r.project); window.dispatchEvent(new Event('carbonsense:project-change')); } }).catch((err) => { if (alive) setError(err.message || 'Project unavailable.'); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [projectId]);
  if (loading) return <main style={{ padding: 24 }}><Skeleton height={220} /></main>;
  if (error || !project) return <main style={{ padding: 36, maxWidth: 700, margin: '0 auto' }}><h2>Project unavailable</h2><p>{error || 'This project could not be found.'}</p><Link to="/projects">Back to projects</Link></main>;
  return <AppLayout project={project} />;
}

export function ProjectSetupPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { refreshMeta } = useFilters();
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [project, setProject] = useState(null);
  useEffect(() => { projectsApi.get(projectId).then((r) => { setProject(r.project); window.dispatchEvent(new Event('carbonsense:project-change')); }).catch((e) => setError(e.message)); }, [projectId]);

  const uploadAndAnalyze = async (event) => {
    event.preventDefault();
    if (!file) { setError('Choose a CSV file to continue.'); return; }
    setError(''); setMessage(''); setBusy('upload');
    try {
      const form = new FormData(); form.append('file', file); form.append('mode', 'replace');
      const uploaded = await dataApi.uploadData(form);
      setProject((current) => ({ ...current, record_count: uploaded.row_count }));
      setMessage(`${uploaded.row_count.toLocaleString()} rows validated and added. Running the analysis…`);
      setBusy('analysis');
      await analysisApi.runAnalysis({ contamination: 'matched' });
      await refreshMeta();
      navigate(`/projects/${projectId}/dashboard`);
    } catch (err) { setError(err.message || 'The CSV could not be processed.'); }
    finally { setBusy(''); }
  };

  const hasDataset = (project?.record_count || 0) > 0;
  const runExisting = async () => {
    setError(''); setMessage(''); setBusy('analysis');
    try { await analysisApi.runAnalysis({ contamination: 'matched' }); await refreshMeta(); navigate(`/projects/${projectId}/dashboard`); }
    catch (err) { setError(err.message || 'Analysis could not be completed.'); }
    finally { setBusy(''); }
  };
  return <div style={{ maxWidth: 900, margin: '0 auto' }}>
    <Link to="/projects" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 18, color: 'var(--ink-muted)', textDecoration: 'none', fontSize: 13 }}><ArrowLeft size={15} /> All projects</Link>
    <PageHeader title={project?.name || 'Set up project'} subtitle="Add the operational CSV for this project. CarbonSense validates the data, runs the analysis, and opens the project dashboard." />
    <Card padding="24px" style={{ maxWidth: 680 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 18 }}><div style={{ width: 38, height: 38, borderRadius: 11, display: 'grid', placeItems: 'center', background: 'var(--accent-light)', color: 'var(--accent)' }}><FolderKanban size={20} /></div><div><div style={{ fontWeight: 700, color: 'var(--ink)' }}>Upload a project dataset</div><div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 3 }}>CSV only · max 25 MB · existing rows in this project will be replaced</div></div></div>
      <form onSubmit={uploadAndAnalyze}>
        <label htmlFor="project-csv" style={{ display: 'block', padding: '30px 20px', textAlign: 'center', border: '1.5px dashed var(--border)', borderRadius: 10, background: 'var(--surface-subtle)', cursor: 'pointer' }}><UploadCloud size={27} color="var(--accent)" style={{ marginBottom: 9 }} /><div style={{ fontWeight: 600, color: 'var(--ink)' }}>{file?.name || 'Choose a CSV file'}</div><div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 5 }}>Select the operational records you want to analyze</div><input id="project-csv" type="file" accept=".csv,text/csv" onChange={(e) => { setFile(e.target.files?.[0] || null); setError(''); }} style={{ display: 'none' }} /></label>
        {error && <div role="alert" style={{ marginTop: 14, padding: 11, borderRadius: 7, background: 'var(--status-positive-bg)', color: 'var(--status-positive)', fontSize: 13 }}>{error}</div>}
        {message && <div role="status" style={{ marginTop: 14, color: 'var(--accent)', fontSize: 13 }}>{message}</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
          <Button type="submit" disabled={!file || Boolean(busy)} icon={busy === 'analysis' ? <Play size={15} /> : <CheckCircle2 size={15} />}>
            {busy === 'upload' ? 'Validating CSV...' : busy === 'analysis' ? 'Analyzing dataset...' : 'Upload and analyze'}
          </Button>
          {hasDataset && <Button type="button" variant="secondary" disabled={Boolean(busy)} onClick={runExisting}>
            {busy === 'analysis' ? 'Analyzing dataset...' : project?.latest_run ? 'Run analysis again' : 'Run analysis on uploaded data'}
          </Button>}
        </div>
      </form>
    </Card>
  </div>;
}

