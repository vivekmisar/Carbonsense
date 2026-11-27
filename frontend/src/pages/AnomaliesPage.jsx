import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell
} from 'recharts';
import { AlertTriangle, Filter, Search, ChevronLeft, ChevronRight, ShieldAlert, Sparkles, ExternalLink } from 'lucide-react';
import { analysisApi } from '../api/analysis.js';
import { useFilters } from '../context/FilterContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card } from '../components/ui/Card.jsx';
import { SeverityChip } from '../components/ui/SeverityChip.jsx';
import { Select } from '../components/ui/Select.jsx';
import { Skeleton, SkeletonTable } from '../components/ui/Skeleton.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { formatNumber, formatMonth } from '../utils/formatters.js';

const SEVERITY_COLORS = {
  High: '#B4532A',
  Medium: '#C08A1E',
  Low: '#8A8F94'
};

const SOURCE_COLORS = {
  electricity: '#1F6F4A',
  diesel: '#6B7280',
  coal: '#1F2937',
  lpg: '#C08A1E'
};

function ScatterTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  if (!d) return null;

  return (
    <div
      style={{
        backgroundColor: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-sm)',
        padding: '8px 12px',
        fontSize: '12px',
        maxWidth: '240px',
        boxShadow: 'none'
      }}
    >
      <div style={{ fontWeight: 600, color: 'var(--ink)', marginBottom: '2px' }}>
        {d.industry_name}
      </div>
      <div style={{ fontSize: '11px', color: 'var(--ink-muted)', marginBottom: '6px' }}>
        {formatMonth(d.month)} · {d.sector}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto auto', gap: '4px 12px', fontSize: '11px' }}>
        <span style={{ color: 'var(--ink-muted)' }}>Z-Score:</span>
        <span className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>
          {d.z > 0 ? `+${d.z.toFixed(2)}` : d.z.toFixed(2)}
        </span>
        <span style={{ color: 'var(--ink-muted)' }}>Intensity:</span>
        <span className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>
          {formatNumber(d.intensity, 2)} kg/u
        </span>
        <span style={{ color: 'var(--ink-muted)' }}>IF Score:</span>
        <span className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>
          {d.score !== undefined ? d.score.toFixed(3) : '—'}
        </span>
        <span style={{ color: 'var(--ink-muted)' }}>Severity:</span>
        <span style={{ fontWeight: 600, color: SEVERITY_COLORS[d.severity] || 'var(--ink)' }}>
          {d.severity}
        </span>
        <span style={{ color: 'var(--ink-muted)' }}>Label Match:</span>
        <span className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>
          {d.confusion_match} ({d.anomaly_flag === 1 ? 'Ground-Truth Anomaly' : 'Normal'})
        </span>
      </div>
    </div>
  );
}

function CustomScatterDot(props) {
  const { cx, cy, payload } = props;
  if (!payload || cx === undefined || cy === undefined) return null;

  const isGroundTruth = payload.anomaly_flag === 1;
  const isFlagged = payload.flag === 1;
  const sev = payload.severity || 'Low';
  const color = SEVERITY_COLORS[sev] || SEVERITY_COLORS.Low;

  return (
    <g key={`scat-${payload.industry_id}-${payload.month}`}>
      {/* Outer ring if ground-truth labeled anomaly */}
      {isGroundTruth && (
        <circle
          cx={cx}
          cy={cy}
          r={7.5}
          fill="none"
          stroke="#B4532A"
          strokeWidth={1.5}
        />
      )}
      {/* Inner circle */}
      <circle
        cx={cx}
        cy={cy}
        r={isFlagged ? 4.5 : 3}
        fill={isFlagged ? color : 'var(--surface-subtle)'}
        stroke={isFlagged ? 'var(--surface)' : 'var(--border)'}
        strokeWidth={1.2}
      />
    </g>
  );
}

export function AnomaliesPage() {
  const { meta, filters: globalFilters } = useFilters();

  const [anomalies, setAnomalies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Local filters
  const [severityFilter, setSeverityFilter] = useState('all');
  const [sectorFilter, setSectorFilter] = useState(globalFilters.sector || 'all');
  const [industryFilter, setIndustryFilter] = useState('all');
  const [flaggedOnly, setFlaggedOnly] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  const fetchAnomalies = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        flagged_only: flaggedOnly ? 'true' : 'false'
      };
      if (severityFilter !== 'all') params.severity = severityFilter;
      if (sectorFilter !== 'all') params.sector = sectorFilter;
      if (industryFilter !== 'all') params.industry_id = industryFilter;

      const res = await analysisApi.getAnomalies(params);
      setAnomalies(res?.anomalies || []);
      setCurrentPage(1);
    } catch (err) {
      console.error('[AnomaliesPage] Fetch failed:', err);
      setError(err.message || 'Failed to load anomaly detections.');
    } finally {
      setLoading(false);
    }
  }, [flaggedOnly, severityFilter, sectorFilter, industryFilter]);

  useEffect(() => {
    fetchAnomalies();
  }, [fetchAnomalies]);

  // Compute summary stats across loaded items
  const stats = useMemo(() => {
    let high = 0;
    let medium = 0;
    let low = 0;
    let tp = 0;
    let fp = 0;
    let fn = 0;
    let tn = 0;

    anomalies.forEach((a) => {
      const sev = a.anomaly?.severity;
      if (sev === 'High') high++;
      else if (sev === 'Medium') medium++;
      else if (sev === 'Low') low++;

      const match = a.confusion_match;
      if (match === 'TP') tp++;
      else if (match === 'FP') fp++;
      else if (match === 'FN') fn++;
      else if (match === 'TN') tn++;
    });

    return { high, medium, low, tp, fp, fn, tn, total: anomalies.length };
  }, [anomalies]);

  // Filtered table rows based on search
  const filteredAnomalies = useMemo(() => {
    if (!searchTerm.trim()) return anomalies;
    const q = searchTerm.toLowerCase();
    return anomalies.filter(
      (a) =>
        a.industry_name.toLowerCase().includes(q) ||
        a.industry_id.toLowerCase().includes(q) ||
        a.sector.toLowerCase().includes(q) ||
        a.month.toLowerCase().includes(q)
    );
  }, [anomalies, searchTerm]);

  // Pagination slice
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAnomalies.slice(start, start + pageSize);
  }, [filteredAnomalies, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredAnomalies.length / pageSize) || 1;

  // Flattened data for Scatter plot
  const scatterData = useMemo(() => {
    return anomalies.map((a) => ({
      industry_id: a.industry_id,
      industry_name: a.industry_name,
      month: a.month,
      sector: a.sector,
      z: a.anomaly?.z || 0,
      intensity: a.intensity || 0,
      score: a.anomaly?.score,
      severity: a.anomaly?.severity || 'Low',
      flag: a.anomaly?.flag || 0,
      anomaly_flag: a.anomaly_flag || 0,
      confusion_match: a.confusion_match || 'TN'
    }));
  }, [anomalies]);

  const sectorOptions = [
    { value: 'all', label: 'All Sectors' },
    ...(meta?.sectors || []).map((s) => ({ value: s, label: s }))
  ];

  const industryOptions = [
    { value: 'all', label: 'All Facilities' },
    ...(meta?.industries || []).map((i) => ({ value: i.industry_id, label: `${i.industry_name} (${i.industry_id})` }))
  ];

  return (
    <div>
      <PageHeader
        title="Operational Anomaly Detections"
        subtitle="Unsupervised Isolation Forest detections verified against ground-truth labels and historical z-score severity."
      />

      {/* Filter Bar */}
      <Card padding="12px 16px" style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', letterSpacing: '0.04em' }}>
              Filters:
            </span>

            {/* Severity Select */}
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              style={{
                height: '30px',
                padding: '0 8px',
                fontSize: '12px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)'
              }}
            >
              <option value="all">All Severities</option>
              <option value="High">High Severity (|z| &ge; 2.5)</option>
              <option value="Medium">Medium Severity (|z| &ge; 1.5)</option>
              <option value="Low">Low Severity</option>
            </select>

            {/* Sector Select */}
            <select
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value)}
              style={{
                height: '30px',
                padding: '0 8px',
                fontSize: '12px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)'
              }}
            >
              {sectorOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>

            {/* Facility Select */}
            <select
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value)}
              style={{
                height: '30px',
                padding: '0 8px',
                fontSize: '12px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
                maxWidth: '220px'
              }}
            >
              {industryOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* Flagged-Only Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer', color: 'var(--ink)' }}>
              <input
                type="checkbox"
                checked={flaggedOnly}
                onChange={(e) => setFlaggedOnly(e.target.checked)}
                style={{ accentColor: 'var(--accent)', cursor: 'pointer' }}
              />
              <span>Flagged Only</span>
            </label>
          </div>
        </div>
      </Card>

      {/* Summary Strip: Severity Counts & Confusion Matrix Badges */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
          gap: '10px',
          marginBottom: '20px'
        }}
      >
        <Card padding="10px 14px">
          <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
            Total Flagged
          </div>
          <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--ink)' }}>
            {formatNumber(stats.total)}
          </div>
        </Card>

        <Card padding="10px 14px">
          <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--severity-high)', marginBottom: '4px' }}>
            High Severity
          </div>
          <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--severity-high)' }}>
            {formatNumber(stats.high)}
          </div>
        </Card>

        <Card padding="10px 14px">
          <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--severity-medium)', marginBottom: '4px' }}>
            Medium Severity
          </div>
          <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--severity-medium)' }}>
            {formatNumber(stats.medium)}
          </div>
        </Card>

        <Card padding="10px 14px">
          <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--severity-low)', marginBottom: '4px' }}>
            Low Severity
          </div>
          <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--severity-low)' }}>
            {formatNumber(stats.low)}
          </div>
        </Card>

        <Card padding="10px 14px">
          <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--status-positive)', marginBottom: '4px' }}>
            True Pos (TP)
          </div>
          <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--status-positive)' }}>
            {formatNumber(stats.tp)}
          </div>
        </Card>

        <Card padding="10px 14px">
          <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--severity-medium)', marginBottom: '4px' }}>
            False Pos (FP)
          </div>
          <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--severity-medium)' }}>
            {formatNumber(stats.fp)}
          </div>
        </Card>

        <Card padding="10px 14px">
          <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
            False Neg (FN)
          </div>
          <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--ink-muted)' }}>
            {formatNumber(stats.fn)}
          </div>
        </Card>

        <Card padding="10px 14px">
          <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
            True Neg (TN)
          </div>
          <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--ink-muted)' }}>
            {formatNumber(stats.tn)}
          </div>
        </Card>
      </div>

      {/* Scatter Plot: z-score on x, intensity on y, color = severity, ring = label */}
      <Card padding="18px 20px" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>
              Operational Distribution: Emission Z-Score vs Carbon Intensity
            </div>
            <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '2px' }}>
              Z-score measures historical emission deviation (Eq. 5). Outer hollow rings denote evaluation ground-truth flags.
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '11px', color: 'var(--ink-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: SEVERITY_COLORS.High }} /> High Sev
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: SEVERITY_COLORS.Medium }} /> Medium Sev
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: SEVERITY_COLORS.Low }} /> Low Sev
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '9px', height: '9px', borderRadius: '50%', border: '1.5px solid #B4532A' }} /> Ground Truth
            </span>
          </div>
        </div>

        <div style={{ height: '320px', width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis
                type="number"
                dataKey="z"
                name="z-score"
                stroke="var(--ink-muted)"
                fontSize={11}
                tickFormatter={(v) => v.toFixed(1)}
                label={{ value: 'Historical Emission Z-Score (z)', position: 'insideBottom', offset: -12, fontSize: 11, fill: 'var(--ink-muted)' }}
              />
              <YAxis
                type="number"
                dataKey="intensity"
                name="Intensity"
                stroke="var(--ink-muted)"
                fontSize={11}
                tickFormatter={(v) => formatNumber(v, 0)}
                label={{ value: 'Carbon Intensity (kg CO2e/unit)', angle: -90, position: 'insideLeft', fontSize: 11, fill: 'var(--ink-muted)' }}
              />
              <Tooltip content={<ScatterTooltip />} />
              <Scatter data={scatterData} shape={<CustomScatterDot />} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Dense Table */}
      <Card padding="0" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>
            Detected Operational Records ({filteredAnomalies.length})
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ position: 'relative' }}>
              <Search size={13} color="var(--ink-muted)" style={{ position: 'absolute', left: '8px', top: '8px' }} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search facility or sector..."
                style={{
                  height: '28px',
                  paddingLeft: '26px',
                  paddingRight: '8px',
                  fontSize: '11px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--ink)',
                  width: '180px'
                }}
              />
            </div>
          </div>
        </div>

        {loading ? (
          <SkeletonTable rows={10} />
        ) : error ? (
          <div style={{ padding: '24px' }}>
            <ErrorState title="Failed to load anomalies" message={error} onRetry={fetchAnomalies} />
          </div>
        ) : filteredAnomalies.length === 0 ? (
          <div style={{ padding: '32px' }}>
            <EmptyState
              icon={<AlertTriangle size={32} color="var(--ink-muted)" />}
              title="No Anomalies Found"
              description="No records match the active filter criteria."
            />
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--surface-subtle)', borderBottom: '1px solid var(--border)' }}>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Month</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Industry</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Sector</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>E_total (t)</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>Intensity</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>z-score</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Severity</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Dominant Source</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>IF Score</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'center' }}>Match</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRows.map((r, i) => {
                  const sev = r.anomaly?.severity || 'Low';
                  const match = r.confusion_match;
                  const matchColor =
                    match === 'TP'
                      ? 'var(--status-positive)'
                      : match === 'FP'
                      ? 'var(--severity-medium)'
                      : 'var(--ink-muted)';

                  return (
                    <tr
                      key={`${r.industry_id}-${r.month}-${i}`}
                      style={{
                        borderBottom: '1px solid var(--border)',
                        transition: 'background-color 120ms'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--surface-subtle)')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      <td style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink)' }}>
                        {formatMonth(r.month)}
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        <Link
                          to={`/industries/${r.industry_id}`}
                          style={{
                            fontWeight: 600,
                            color: 'var(--accent)',
                            textDecoration: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          {r.industry_name} <ExternalLink size={11} />
                        </Link>
                        <div className="mono" style={{ fontSize: '10px', color: 'var(--ink-muted)' }}>
                          {r.industry_id}
                        </div>
                      </td>
                      <td style={{ padding: '10px 14px', color: 'var(--ink)' }}>{r.sector}</td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 500 }}>
                        {formatNumber(r.emissions_t, 2)}
                      </td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right' }}>
                        {formatNumber(r.intensity, 2)}
                      </td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right', color: (r.anomaly?.z || 0) >= 1.5 ? 'var(--severity-high)' : 'var(--ink)' }}>
                        {(r.anomaly?.z || 0) > 0 ? `+${(r.anomaly?.z || 0).toFixed(2)}` : (r.anomaly?.z || 0).toFixed(2)}
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        <SeverityChip severity={sev} size="small" />
                      </td>
                      <td style={{ padding: '10px 14px', textTransform: 'capitalize' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 500 }}>
                          <span
                            style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '50%',
                              backgroundColor: SOURCE_COLORS[r.dominant_source] || 'var(--ink-muted)'
                            }}
                          />
                          {r.dominant_source}
                        </span>
                      </td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right' }}>
                        {r.anomaly?.score !== undefined ? r.anomaly.score.toFixed(3) : '—'}
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                        <span
                          className="mono"
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '2px 6px',
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--surface-subtle)',
                            border: '1px solid var(--border)',
                            color: matchColor
                          }}
                        >
                          {match}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Pagination Controls */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 16px',
                borderTop: '1px solid var(--border)',
                fontSize: '12px',
                color: 'var(--ink-muted)'
              }}
            >
              <div>
                Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredAnomalies.length)} of {filteredAnomalies.length} entries
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  style={{
                    padding: '4px 8px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--surface)',
                    cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
                    opacity: currentPage <= 1 ? 0.5 : 1
                  }}
                >
                  <ChevronLeft size={13} />
                </button>
                <span className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>
                  {currentPage} / {totalPages}
                </span>
                <button
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                  style={{
                    padding: '4px 8px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--surface)',
                    cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
                    opacity: currentPage >= totalPages ? 0.5 : 1
                  }}
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}