import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Database,
  Upload,
  Play,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  FileText,
  Clock,
  Layers,
  Calendar,
  Building2,
  Tag
} from 'lucide-react';
import { dataApi } from '../api/data.js';
import { analysisApi } from '../api/analysis.js';
import { useFilters } from '../context/FilterContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { formatNumber, formatMonth } from '../utils/formatters.js';

export function DataManagementPage() {
  const { refreshMeta } = useFilters();
  const fileInputRef = useRef(null);

  const [meta, setMeta] = useState(null);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [errorMeta, setErrorMeta] = useState(null);

  // Upload state
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadMode, setUploadMode] = useState('replace'); // 'replace' | 'append'
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState(null);
  const [uploadError, setUploadError] = useState(null);

  // Analysis Run state
  const [contaminationMode, setContaminationMode] = useState('matched'); // 'matched' | 'reference' | 'custom'
  const [customContamination, setCustomContamination] = useState('0.15');
  const [runningAnalysis, setRunningAnalysis] = useState(false);
  const [runMessage, setRunMessage] = useState(null);
  const [runError, setRunError] = useState(null);

  const fetchMeta = useCallback(async () => {
    try {
      setLoadingMeta(true);
      setErrorMeta(null);
      const res = await dataApi.getMeta();
      setMeta(res);
    } catch (err) {
      console.error('[DataManagementPage] Meta fetch failed:', err);
      setErrorMeta(err.message || 'Failed to load dataset metadata.');
    } finally {
      setLoadingMeta(false);
    }
  }, []);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  // Handle file select
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.name.endsWith('.csv')) {
        setUploadError('Only CSV files (.csv) are accepted.');
        setSelectedFile(null);
        return;
      }
      setSelectedFile(file);
      setUploadError(null);
      setUploadMessage(null);
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (!file.name.endsWith('.csv')) {
        setUploadError('Only CSV files (.csv) are accepted.');
        setSelectedFile(null);
        return;
      }
      setSelectedFile(file);
      setUploadError(null);
      setUploadMessage(null);
    }
  };

  // Submit CSV upload
  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Please select a CSV file first.');
      return;
    }

    try {
      setUploading(true);
      setUploadError(null);
      setUploadMessage(null);

      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('mode', uploadMode);

      const res = await dataApi.uploadData(formData);
      setUploadMessage(res?.message || `Successfully ingested ${selectedFile.name} (mode: ${uploadMode}). Analysis status is now stale; please trigger a new model execution.`);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await fetchMeta();
      await refreshMeta();
    } catch (err) {
      console.error('[DataManagementPage] Upload failed:', err);
      setUploadError(err.message || 'Failed to upload CSV file.');
    } finally {
      setUploading(false);
    }
  };

  // Trigger M1-M4 ML Pipeline
  const handleRunAnalysis = async () => {
    try {
      setRunningAnalysis(true);
      setRunError(null);
      setRunMessage(null);

      let contVal = contaminationMode;
      if (contaminationMode === 'custom') {
        contVal = parseFloat(customContamination) || 0.10;
      }

      const res = await analysisApi.runAnalysis({ contamination: contVal });
      setRunMessage(res?.message || `Analysis pipeline executed successfully. ${formatNumber(res?.row_count ?? 0)} records processed across ${formatNumber(res?.industry_count ?? 0)} facilities.`);
      await fetchMeta();
      await refreshMeta();
    } catch (err) {
      console.error('[DataManagementPage] Run failed:', err);
      setRunError(err.message || 'Pipeline execution failed.');
    } finally {
      setRunningAnalysis(false);
    }
  };

  const latestRun = meta?.latest_run;

  return (
    <div>
      <PageHeader
        title="Dataset Management & ML Orchestration"
        subtitle="Manage the CSV and analytics run for the current project workspace."
      />

      {/* Dataset Summary Cards */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)', marginBottom: '10px' }}>
          Active Database Summary
        </div>

        {loadingMeta ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '14px' }}>
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} height={80} />
            ))}
          </div>
        ) : errorMeta ? (
          <ErrorState title="Failed to load dataset metadata" message={errorMeta} onRetry={fetchMeta} />
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '12px'
            }}
          >
            <Card padding="12px 16px">
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                <FileText size={13} /> Source Dataset
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>
                Uploaded project CSV
              </div>
            </Card>

            <Card padding="12px 16px">
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                <Database size={13} /> Operational Records
              </div>
              <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--ink)' }}>
                {formatNumber(meta?.total_records)}
              </div>
            </Card>

            <Card padding="12px 16px">
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                <Building2 size={13} /> Monitored Facilities
              </div>
              <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--ink)' }}>
                {meta?.industries?.length ?? 0}
              </div>
            </Card>

            <Card padding="12px 16px">
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                <Layers size={13} /> Industrial Sectors
              </div>
              <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--ink)' }}>
                {meta?.sectors?.length ?? 0}
              </div>
            </Card>

            <Card padding="12px 16px">
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                <Calendar size={13} /> Temporal Span
              </div>
              <div className="mono" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>
                {meta?.date_range?.from} — {meta?.date_range?.to}
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Grid: CSV Upload Section & Run Analysis Section */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))',
          gap: '24px',
          alignItems: 'start',
          marginBottom: '24px'
        }}
      >
        {/* CSV Ingestion Form */}
        <Card padding="20px 24px">
          <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
            Operational CSV Ingestion
          </div>
          <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginBottom: '16px' }}>
            Upload raw monthly operational rows. Columns are validated strictly against dataset schema.
          </div>

          <form onSubmit={handleUploadSubmit}>
            {/* Drag and Drop Zone */}
            <div
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: '1.5px dashed var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: '28px 20px',
                textAlign: 'center',
                backgroundColor: 'var(--surface-subtle)',
                cursor: 'pointer',
                marginBottom: '16px',
                transition: 'border-color 150ms'
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <Upload size={28} color="var(--accent)" style={{ margin: '0 auto 8px' }} />
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>
                {selectedFile ? selectedFile.name : 'Choose a CSV file or drag and drop here'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--ink-muted)', marginTop: '4px' }}>
                {selectedFile ? `${(selectedFile.size / 1024).toFixed(1)} KB` : 'Canonical structure with industry_id, month, energy meters, volume'}
              </div>
            </div>

            {/* Ingestion Mode Radio Group */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '6px' }}>
                Ingestion Mode:
              </label>
              <div style={{ display: 'flex', gap: '16px', fontSize: '13px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="uploadMode"
                    value="replace"
                    checked={uploadMode === 'replace'}
                    onChange={() => setUploadMode('replace')}
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  <span><strong>Replace</strong> (replaces this project's dataset)</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="uploadMode"
                    value="append"
                    checked={uploadMode === 'append'}
                    onChange={() => setUploadMode('append')}
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  <span><strong>Append</strong> (adds or updates rows in this project)</span>
                </label>
              </div>
            </div>

            {/* Feedback Banners */}
            {uploadError && (
              <div style={{ padding: '10px 12px', backgroundColor: 'var(--status-positive-bg)', border: '1px solid var(--status-positive-border)', borderRadius: 'var(--radius-sm)', fontSize: '12px', color: 'var(--status-positive)', marginBottom: '14px' }}>
                {uploadError}
              </div>
            )}

            {uploadMessage && (
              <div style={{ padding: '10px 12px', backgroundColor: 'var(--accent-subtle)', border: '1px solid var(--accent)', borderRadius: 'var(--radius-sm)', fontSize: '12px', color: 'var(--accent)', marginBottom: '14px' }}>
                {uploadMessage}
              </div>
            )}

            <Button type="submit" disabled={!selectedFile || uploading} style={{ width: '100%' }}>
              {uploading ? 'Validating and Ingesting...' : 'Upload & Process CSV'}
            </Button>
          </form>
        </Card>

        {/* Pipeline Execution Card */}
        <Card padding="20px 24px">
          <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
            Execute M1-M4 Analytics Pipeline
          </div>
          <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginBottom: '16px' }}>
            Dispatches full operational records to stateless Python <code className="mono">calc-service</code> (:8001) for ML training and evaluation.
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '6px' }}>
              Isolation Forest Contamination Mode:
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="contaminationMode"
                  value="matched"
                  checked={contaminationMode === 'matched'}
                  onChange={() => setContaminationMode('matched')}
                  style={{ accentColor: 'var(--accent)' }}
                />
                <span><strong>Matched Contamination:</strong> Auto-matches label prevalence (~21.9%)</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="contaminationMode"
                  value="reference"
                  checked={contaminationMode === 'reference'}
                  onChange={() => setContaminationMode('reference')}
                  style={{ accentColor: 'var(--accent)' }}
                />
                <span><strong>Reference Contamination:</strong> Standard 10.0% (0.10)</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="contaminationMode"
                  value="custom"
                  checked={contaminationMode === 'custom'}
                  onChange={() => setContaminationMode('custom')}
                  style={{ accentColor: 'var(--accent)' }}
                />
                <span><strong>Custom Rate:</strong></span>
                {contaminationMode === 'custom' && (
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="0.5"
                    value={customContamination}
                    onChange={(e) => setCustomContamination(e.target.value)}
                    className="mono"
                    style={{
                      width: '80px',
                      height: '26px',
                      padding: '0 6px',
                      fontSize: '12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border)'
                    }}
                  />
                )}
              </label>
            </div>
          </div>

          {/* Run Status Information */}
          <div style={{ padding: '12px', backgroundColor: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)', marginBottom: '16px', fontSize: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span style={{ color: 'var(--ink-muted)' }}>Latest Completed Run:</span>
              <span className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>
                {latestRun?.run_id || 'No completed run'}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span style={{ color: 'var(--ink-muted)' }}>Processed Rows:</span>
              <span className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>
                {latestRun ? `${formatNumber(latestRun.row_count)} rows (${formatNumber(latestRun.industry_count)} facilities)` : '—'}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--ink-muted)' }}>Contamination Parameter:</span>
              <span className="mono" style={{ fontWeight: 600, color: 'var(--accent)' }}>
                {latestRun?.contamination_used ?? '—'}
              </span>
            </div>
          </div>

          {/* Feedback Banners */}
          {runError && (
            <div style={{ padding: '10px 12px', backgroundColor: 'var(--status-positive-bg)', border: '1px solid var(--status-positive-border)', borderRadius: 'var(--radius-sm)', fontSize: '12px', color: 'var(--status-positive)', marginBottom: '14px' }}>
              {runError}
            </div>
          )}

          {runMessage && (
            <div style={{ padding: '10px 12px', backgroundColor: 'var(--accent-subtle)', border: '1px solid var(--accent)', borderRadius: 'var(--radius-sm)', fontSize: '12px', color: 'var(--accent)', marginBottom: '14px' }}>
              {runMessage}
            </div>
          )}

          <Button onClick={handleRunAnalysis} disabled={runningAnalysis} style={{ width: '100%' }}>
            <Play size={14} style={{ marginRight: '6px' }} />
            {runningAnalysis ? 'Executing ML Pipeline in calc-service...' : 'Run Full Analysis Pipeline'}
          </Button>
        </Card>
      </div>
    </div>
  );
}
