import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Plus, ArrowRight, UploadCloud, Leaf, X, FileSpreadsheet, CheckCircle2 } from 'lucide-react';
import { projectsApi } from '../api/projects.js';
import { dataApi } from '../api/data.js';
import { analysisApi } from '../api/analysis.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';

export function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);

  const refresh = async () => {
    setLoading(true); setError('');
    try { const result = await projectsApi.list(); setProjects(result.projects || []); }
    catch (err) { setError(err.message || 'Could not load projects.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (!success) return undefined;
    const timer = window.setTimeout(() => setSuccess(''), 4500);
    return () => window.clearTimeout(timer);
  }, [success]);

  const openCreate = () => { setName(''); setDescription(''); setFile(null); setError(''); setModalOpen(true); };
  const createProject = async (event) => {
    event.preventDefault();
    if (!name.trim() || !file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) { setError('Choose a CSV file to create this project.'); return; }
    setCreating(true); setError(''); setSuccess('');
    let createdProject = null;
    try {
      const created = await projectsApi.create({ name: name.trim(), description: description.trim() });
      createdProject = created.project;
      localStorage.setItem('carbonsense_project_id', createdProject.id);
      window.dispatchEvent(new Event('carbonsense:project-change'));
      const form = new FormData();
      form.append('file', file);
      form.append('mode', 'replace');
      await dataApi.uploadData(form);
      await analysisApi.runAnalysis({ contamination: 'matched' });
      window.dispatchEvent(new Event('carbonsense:project-change'));
      setModalOpen(false);
      setSuccess(`Project "${createdProject.name}" was created successfully.`);
      await refresh();
    } catch (err) {
      if (createdProject) {
        setModalOpen(false);
        setSuccess(`Project "${createdProject.name}" was created. Dataset setup needs attention.`);
        setError(err.message || 'The project was created, but its CSV could not be analyzed. Open the project card to retry.');
        await refresh();
      } else {
        setError(err.message || 'Could not create project.');
      }
    } finally { setCreating(false); }
  };

  return <div style={{ maxWidth: 1120, margin: '0 auto' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 16, flexWrap: 'wrap', marginBottom: 22 }}>
      <PageHeader title="Projects" subtitle="Create a workspace for each facility, reporting period, or client dataset." />
      <Button onClick={openCreate} icon={<Plus size={16} />}>New project</Button>
    </div>
    {success && <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 18, padding: '12px 15px', borderRadius: 9, background: 'var(--accent-light)', border: '1px solid var(--status-negative-border)', color: 'var(--accent)', fontSize: 13, fontWeight: 600 }}><CheckCircle2 size={17} />{success}</div>}
    {error && <div role="alert" style={{ marginBottom: 18, padding: 12, borderRadius: 8, background: 'var(--status-positive-bg)', color: 'var(--status-positive)', fontSize: 13 }}>{error}</div>}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ink-muted)', fontSize: 13 }}><FolderKanban size={16} />{projects.length} {projects.length === 1 ? 'project' : 'projects'}</div>
    </div>
    {loading ? <Skeleton height={180} /> : projects.length === 0 ? <Card padding="64px 24px" style={{ textAlign: 'center', borderStyle: 'dashed' }}>
      <div style={{ width: 58, height: 58, borderRadius: 17, margin: '0 auto 17px', display: 'grid', placeItems: 'center', background: 'var(--accent-light)', color: 'var(--accent)' }}><FolderKanban size={27} /></div>
      <h2 style={{ margin: '0 0 8px', fontSize: 20, color: 'var(--ink)' }}>Your first project starts here</h2>
      <p style={{ maxWidth: 460, margin: '0 auto 21px', color: 'var(--ink-muted)', lineHeight: 1.6 }}>Add a name, a short description, and the CSV you want to analyze. Your dedicated dashboard will be ready when processing finishes.</p>
      <Button onClick={openCreate} icon={<Plus size={16} />}>Create your first project</Button>
    </Card> : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
      {projects.map((project) => {
        const ready = Boolean(project.latest_run);
        return <Card key={project.id} padding="0" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 214 }}>
          <div style={{ padding: '19px 20px 15px', display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 12 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}><div style={{ width: 42, height: 42, flexShrink: 0, borderRadius: 13, display: 'grid', placeItems: 'center', background: 'var(--accent-light)', color: 'var(--accent)' }}><Leaf size={20} /></div><div><h3 style={{ fontSize: 16, margin: 0, color: 'var(--ink)' }}>{project.name}</h3><div style={{ marginTop: 4, color: 'var(--ink-muted)', fontSize: 11 }}>{ready ? 'Analysis ready' : project.record_count ? 'Dataset uploaded · analysis pending' : 'Waiting for dataset'}</div></div></div>
            <span style={{ width: 9, height: 9, marginTop: 5, flexShrink: 0, borderRadius: '50%', background: ready ? 'var(--accent)' : 'var(--severity-medium)' }} title={ready ? 'Ready' : 'Setup needed'} />
          </div>
          <div style={{ padding: '0 20px', flex: 1 }}><p style={{ margin: '0 0 12px', minHeight: 36, color: 'var(--ink-muted)', fontSize: 12, lineHeight: 1.5 }}>{project.description || 'No project description added.'}</p><div style={{ display: 'flex', gap: 14, color: 'var(--ink-muted)', fontSize: 11 }}><span><FileSpreadsheet size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />{(project.record_count || 0).toLocaleString()} rows</span>{project.latest_run?.created_at && <span>Updated {new Date(project.latest_run.created_at).toLocaleDateString()}</span>}</div></div>
          <div style={{ marginTop: 18, padding: '12px 20px', borderTop: '1px solid var(--border-subtle)', background: 'var(--surface-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span style={{ color: 'var(--ink-muted)', fontSize: 11 }}>{ready ? 'Carbon dashboard' : 'Project setup'}</span><Link to={`/projects/${project.id}/${ready ? 'dashboard' : 'setup'}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--accent)', fontWeight: 700, fontSize: 12, textDecoration: 'none' }}>{ready ? 'View project' : 'Continue setup'}<ArrowRight size={14} /></Link></div>
        </Card>;
      })}
    </div>}

    {modalOpen && <div role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !creating) setModalOpen(false); }} style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'grid', placeItems: 'center', padding: 18, background: 'rgba(16, 24, 20, 0.48)' }}>
      <Card padding="0" style={{ width: 'min(600px, 100%)', maxHeight: 'min(90vh, 780px)', overflowY: 'auto', boxShadow: '0 24px 70px rgba(0,0,0,.22)' }}>
        <div style={{ padding: '20px 23px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}><div><h2 style={{ margin: 0, color: 'var(--ink)', fontSize: 19 }}>Create a project</h2><p style={{ margin: '5px 0 0', color: 'var(--ink-muted)', fontSize: 12 }}>Set up the workspace and upload its dataset in one step.</p></div><button type="button" onClick={() => setModalOpen(false)} disabled={creating} aria-label="Close" style={{ border: 0, background: 'transparent', color: 'var(--ink-muted)', cursor: 'pointer', padding: 4 }}><X size={19} /></button></div>
        <form onSubmit={createProject} style={{ padding: '20px 23px 23px' }}>
          <label style={{ display: 'block', marginBottom: 15, color: 'var(--ink)', fontWeight: 600, fontSize: 12 }}>Project name <span style={{ color: 'var(--status-positive)' }}>*</span><input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. North Plant Carbon Review" required style={{ display: 'block', marginTop: 7, width: '100%', height: 42, padding: '0 12px', borderRadius: 7, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--ink)' }} /></label>
          <label style={{ display: 'block', marginBottom: 16, color: 'var(--ink)', fontWeight: 600, fontSize: 12 }}>Description <span style={{ color: 'var(--ink-muted)', fontWeight: 400 }}>(optional)</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} rows={3} placeholder="What does this project cover?" style={{ display: 'block', marginTop: 7, width: '100%', resize: 'vertical', padding: '10px 12px', borderRadius: 7, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--ink)', font: 'inherit', fontSize: 13 }} /></label>
          <label htmlFor="new-project-csv" style={{ display: 'block', padding: '22px 16px', textAlign: 'center', border: '1.5px dashed var(--border-strong)', borderRadius: 9, background: 'var(--surface-subtle)', cursor: 'pointer' }}><UploadCloud size={25} color="var(--accent)" style={{ marginBottom: 7 }} /><div style={{ color: 'var(--ink)', fontSize: 13, fontWeight: 600 }}>{file?.name || 'Choose the project CSV'}</div><div style={{ color: 'var(--ink-muted)', fontSize: 11, marginTop: 5 }}>CSV only · up to 25 MB</div><input id="new-project-csv" type="file" accept=".csv,text/csv" required onChange={(e) => { setFile(e.target.files?.[0] || null); setError(''); }} style={{ display: 'none' }} /></label>
          {error && <div role="alert" style={{ marginTop: 13, padding: 10, borderRadius: 7, background: 'var(--status-positive-bg)', color: 'var(--status-positive)', fontSize: 12 }}>{error}</div>}
          <div style={{ marginTop: 19, display: 'flex', justifyContent: 'end', gap: 9 }}><Button type="button" variant="secondary" disabled={creating} onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit" disabled={creating || !name.trim() || !file} icon={<Plus size={15} />}>{creating ? 'Creating and analyzing...' : 'Create project'}</Button></div>
        </form>
      </Card>
    </div>}
  </div>;
}
