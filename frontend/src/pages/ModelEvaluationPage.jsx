import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { Cpu, ShieldCheck, Activity, AlertCircle, Info, CheckCircle2 } from 'lucide-react';
import { analysisApi } from '../api/analysis.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { formatNumber, formatPercent } from '../utils/formatters.js';

function MetricBarTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div
      style={{
        backgroundColor: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-sm)',
        padding: '8px 12px',
        fontSize: '12px',
        boxShadow: 'none'
      }}
    >
      <div style={{ fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
        {label}
      </div>
      {payload.map((p, i) => (
        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', color: 'var(--ink)' }}>
          <span style={{ color: 'var(--ink-muted)' }}>{p.name}:</span>
          <span className="mono" style={{ fontWeight: 600 }}>
            {p.value.toFixed(4)} ({formatPercent(p.value * 100, 1)})
          </span>
        </div>
      ))}
    </div>
  );
}

export function ModelEvaluationPage() {
  const [metricsData, setMetricsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Mode: 'matched' | 'reference'
  const [mode, setMode] = useState('matched');

  const fetchMetrics = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await analysisApi.getMetrics();
      setMetricsData(res);
    } catch (err) {
      console.error('[ModelEvaluationPage] Fetch failed:', err);
      setError(err.message || 'Failed to load model evaluation metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, []);

  const latestRun = metricsData?.latest_run;
  const metricsByMode = latestRun?.metrics || {};

  // Active metrics based on selected mode
  const activeMetrics = useMemo(() => {
    return metricsByMode[mode] || null;
  }, [metricsByMode, mode]);

  const inSample = activeMetrics?.in_sample || {};
  const timeSplit = activeMetrics?.time_split || {};
  const confusion = inSample.confusion || { tp: 0, fp: 0, tn: 0, fn: 0 };

  // Grouped bar chart data
  const comparisonData = useMemo(() => {
    return [
      {
        metric: 'Precision',
        in_sample: inSample.precision || 0,
        time_split: timeSplit.precision || 0
      },
      {
        metric: 'Recall',
        in_sample: inSample.recall || 0,
        time_split: timeSplit.recall || 0
      },
      {
        metric: 'F1 Score',
        in_sample: inSample.f1 || 0,
        time_split: timeSplit.f1 || 0
      },
      {
        metric: 'ROC-AUC',
        in_sample: inSample.roc_auc || 0,
        time_split: timeSplit.roc_auc || 0
      }
    ];
  }, [inSample, timeSplit]);

  if (loading) {
    return (
      <div>
        <Skeleton height={40} style={{ marginBottom: '20px' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px', marginBottom: '20px' }}>
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} height={88} />
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
          <Skeleton height={280} />
          <Skeleton height={280} />
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Failed to load metrics" message={error} onRetry={fetchMetrics} />;
  }

  if (!latestRun || !activeMetrics) {
    return (
      <div>
        <PageHeader
          title="Model Evaluation & Validation Protocol"
          subtitle="Empirical performance metrics from the latest analysis run."
        />
        <EmptyState
          title="No evaluation results yet"
          description="Run the analysis pipeline on a dataset with anomaly_flag labels to calculate these metrics."
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Model Evaluation & Validation Protocol"
        subtitle="Empirical performance benchmarks for unsupervised Isolation Forest anomaly detection cross-evaluated against ground-truth labels."
      />

      {/* Contamination Mode Segmented Toggle */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '12px 16px',
          backgroundColor: 'var(--surface-subtle)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          marginBottom: '20px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
            Contamination Mode:
          </span>
          <div style={{ display: 'inline-flex', padding: '2px', backgroundColor: 'var(--border)', borderRadius: 'var(--radius-sm)' }}>
            <button
              onClick={() => setMode('matched')}
              style={{
                padding: '4px 12px',
                fontSize: '12px',
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                cursor: 'pointer',
                backgroundColor: mode === 'matched' ? 'var(--surface)' : 'transparent',
                color: mode === 'matched' ? 'var(--ink)' : 'var(--ink-muted)',
                boxShadow: mode === 'matched' ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
              }}
            >
              Matched ({(activeMetrics.contamination * 100).toFixed(1)}% label prevalence)
            </button>
            <button
              onClick={() => setMode('reference')}
              style={{
                padding: '4px 12px',
                fontSize: '12px',
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                cursor: 'pointer',
                backgroundColor: mode === 'reference' ? 'var(--surface)' : 'transparent',
                color: mode === 'reference' ? 'var(--ink)' : 'var(--ink-muted)',
                boxShadow: mode === 'reference' ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
              }}
            >
              Reference (10.0% baseline)
            </button>
          </div>
        </div>

        <div style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>
          Active Run: <span className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>{latestRun?.run_id || 'run_latest'}</span> · Contamination: <span className="mono" style={{ fontWeight: 600, color: 'var(--accent)' }}>{activeMetrics.contamination}</span>
        </div>
      </div>

      {/* Primary Metrics Tiles */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '14px',
          marginBottom: '24px'
        }}
      >
        <Card padding="14px 16px">
          <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--ink-muted)', marginBottom: '6px' }}>
            Precision
          </div>
          <div className="mono" style={{ fontSize: '24px', fontWeight: 600, color: 'var(--ink)' }}>
            {formatPercent((inSample.precision || 0) * 100, 1)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--ink-muted)', marginTop: '4px' }}>
            Time-split: <strong className="mono">{formatPercent((timeSplit.precision || 0) * 100, 1)}</strong>
          </div>
        </Card>

        <Card padding="14px 16px">
          <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--ink-muted)', marginBottom: '6px' }}>
            Recall
          </div>
          <div className="mono" style={{ fontSize: '24px', fontWeight: 600, color: 'var(--ink)' }}>
            {formatPercent((inSample.recall || 0) * 100, 1)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--ink-muted)', marginTop: '4px' }}>
            Time-split: <strong className="mono">{formatPercent((timeSplit.recall || 0) * 100, 1)}</strong>
          </div>
        </Card>

        <Card padding="14px 16px">
          <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--ink-muted)', marginBottom: '6px' }}>
            F1 Score
          </div>
          <div className="mono" style={{ fontSize: '24px', fontWeight: 600, color: 'var(--accent)' }}>
            {(inSample.f1 || 0).toFixed(4)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--ink-muted)', marginTop: '4px' }}>
            Time-split: <strong className="mono">{(timeSplit.f1 || 0).toFixed(4)}</strong>
          </div>
        </Card>

        <Card padding="14px 16px">
          <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--ink-muted)', marginBottom: '6px' }}>
            ROC-AUC
          </div>
          <div className="mono" style={{ fontSize: '24px', fontWeight: 600, color: 'var(--status-positive)' }}>
            {(inSample.roc_auc || 0).toFixed(4)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--ink-muted)', marginTop: '4px' }}>
            Time-split: <strong className="mono">{(timeSplit.roc_auc || 0).toFixed(4)}</strong>
          </div>
        </Card>
      </div>

      {/* Grid: Confusion Matrix (2x2 Grid) & Grouped Bar Comparison Chart */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))',
          gap: '20px',
          marginBottom: '24px'
        }}
      >
        {/* Confusion Matrix (2x2 Grid) */}
        <Card padding="18px 20px">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>
                Confusion Matrix (In-Sample Protocol)
              </div>
              <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                Classification counts evaluated across {formatNumber(latestRun?.row_count)} operational records.
              </div>
            </div>
            <span
              className="mono"
              style={{
                fontSize: '11px',
                padding: '2px 8px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--surface-subtle)',
                border: '1px solid var(--border)'
              }}
            >
              c = {activeMetrics.contamination}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '120px 1fr 1fr',
              gap: '8px',
              fontSize: '12px'
            }}
          >
            {/* Row 0: Column Headers */}
            <div />
            <div style={{ textAlign: 'center', fontWeight: 600, color: 'var(--ink)', padding: '6px' }}>
              Actual Anomaly (1)
            </div>
            <div style={{ textAlign: 'center', fontWeight: 600, color: 'var(--ink-muted)', padding: '6px' }}>
              Actual Normal (0)
            </div>

            {/* Row 1: Predicted Anomaly */}
            <div style={{ fontWeight: 600, color: 'var(--ink)', display: 'flex', alignItems: 'center' }}>
              Predicted Anomaly (-1)
            </div>
            {/* TP */}
            <div
              style={{
                padding: '16px',
                backgroundColor: 'var(--accent-subtle)',
                border: '1px solid var(--accent)',
                borderRadius: 'var(--radius-sm)',
                textAlign: 'center'
              }}
            >
              <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--accent)', marginBottom: '4px' }}>
                True Positive (TP)
              </div>
              <div className="mono" style={{ fontSize: '22px', fontWeight: 600, color: 'var(--accent)' }}>
                {formatNumber(confusion.tp)}
              </div>
              <div style={{ fontSize: '10px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                Correctly Flagged
              </div>
            </div>
            {/* FP */}
            <div
              style={{
                padding: '16px',
                backgroundColor: 'var(--severity-medium-bg)',
                border: '1px solid var(--severity-medium-border)',
                borderRadius: 'var(--radius-sm)',
                textAlign: 'center'
              }}
            >
              <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--severity-medium)', marginBottom: '4px' }}>
                False Positive (FP)
              </div>
              <div className="mono" style={{ fontSize: '22px', fontWeight: 600, color: 'var(--severity-medium)' }}>
                {formatNumber(confusion.fp)}
              </div>
              <div style={{ fontSize: '10px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                Spurious Detection
              </div>
            </div>

            {/* Row 2: Predicted Normal */}
            <div style={{ fontWeight: 600, color: 'var(--ink-muted)', display: 'flex', alignItems: 'center' }}>
              Predicted Normal (+1)
            </div>
            {/* FN */}
            <div
              style={{
                padding: '16px',
                backgroundColor: 'var(--surface-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                textAlign: 'center'
              }}
            >
              <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                False Negative (FN)
              </div>
              <div className="mono" style={{ fontSize: '22px', fontWeight: 600, color: 'var(--ink-muted)' }}>
                {formatNumber(confusion.fn)}
              </div>
              <div style={{ fontSize: '10px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                Missed Anomaly
              </div>
            </div>
            {/* TN */}
            <div
              style={{
                padding: '16px',
                backgroundColor: 'var(--surface-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                textAlign: 'center'
              }}
            >
              <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink)', marginBottom: '4px' }}>
                True Negative (TN)
              </div>
              <div className="mono" style={{ fontSize: '22px', fontWeight: 600, color: 'var(--ink)' }}>
                {formatNumber(confusion.tn)}
              </div>
              <div style={{ fontSize: '10px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                Correctly Normal
              </div>
            </div>
          </div>
        </Card>

        {/* Grouped Bar Chart: In-Sample vs Time-Split */}
        <Card padding="18px 20px">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>
                Evaluation Protocol Comparison
              </div>
              <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                Comparing in-sample results with a chronological split using the first two-thirds of each facility's records for training.
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: 'var(--ink-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '8px', backgroundColor: 'var(--ink)' }} /> In-Sample
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '8px', backgroundColor: 'var(--accent)' }} /> Time-Split
              </span>
            </div>
          </div>

          <div style={{ height: '230px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="metric" stroke="var(--ink-muted)" fontSize={11} />
                <YAxis stroke="var(--ink-muted)" fontSize={11} domain={[0, 1.05]} tickFormatter={(v) => v.toFixed(1)} />
                <Tooltip content={<MetricBarTooltip />} />
                <Bar dataKey="in_sample" name="In-Sample" fill="var(--ink)" radius={[2, 2, 0, 0]} />
                <Bar dataKey="time_split" name="Time-Split" fill="var(--accent)" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Model Card Block & Honest Methodological Note */}
      <Card padding="20px 24px">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Cpu size={18} color="var(--accent)" />
          <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--ink)' }}>
            Model Card: Industrial Isolation Forest (M3)
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '12px',
            marginBottom: '16px',
            fontSize: '12px'
          }}
        >
          <div style={{ padding: '10px 12px', backgroundColor: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)' }}>
            <span style={{ color: 'var(--ink-muted)' }}>Algorithm:</span>
            <div style={{ fontWeight: 600, color: 'var(--ink)', marginTop: '2px' }}>Isolation Forest</div>
          </div>

          <div style={{ padding: '10px 12px', backgroundColor: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)' }}>
            <span style={{ color: 'var(--ink-muted)' }}>Estimators:</span>
            <div className="mono" style={{ fontWeight: 600, color: 'var(--ink)', marginTop: '2px' }}>100 trees</div>
          </div>

          <div style={{ padding: '10px 12px', backgroundColor: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)' }}>
            <span style={{ color: 'var(--ink-muted)' }}>Feature Vector:</span>
            <div className="mono" style={{ fontWeight: 600, color: 'var(--ink)', marginTop: '2px' }}>[E_total, intensity]</div>
          </div>

          <div style={{ padding: '10px 12px', backgroundColor: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)' }}>
            <span style={{ color: 'var(--ink-muted)' }}>Scope & Scaling:</span>
            <div style={{ fontWeight: 600, color: 'var(--ink)', marginTop: '2px' }}>Per-industry StandardScaler</div>
          </div>

          <div style={{ padding: '10px 12px', backgroundColor: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)' }}>
            <span style={{ color: 'var(--ink-muted)' }}>Random Seed:</span>
            <div className="mono" style={{ fontWeight: 600, color: 'var(--ink)', marginTop: '2px' }}>42 (deterministic)</div>
          </div>

          <div style={{ padding: '10px 12px', backgroundColor: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)' }}>
            <span style={{ color: 'var(--ink-muted)' }}>Small-Sample Fallback:</span>
            <div style={{ fontWeight: 600, color: 'var(--ink)', marginTop: '2px' }}>|z| &gt; 2 (n &lt; 12)</div>
          </div>
        </div>

        {/* Short Honest Note */}
        <div
          style={{
            padding: '12px 14px',
            backgroundColor: 'var(--surface-subtle)',
            borderLeft: '3px solid var(--accent)',
            borderRadius: '0 var(--radius-sm) var(--radius-sm) 0',
            fontSize: '12px',
            color: 'var(--ink)',
            lineHeight: 1.5
          }}
        >
          <strong style={{ color: 'var(--ink)' }}>Methodological Note on Evaluation Protocols:</strong> In-sample evaluation follows the research paper protocol. Time-split evaluation trains on the first two-thirds of each facility's records and scores the final third. The ground-truth <code className="mono">anomaly_flag</code> column is excluded from model features and used only for post-hoc evaluation.
        </div>
      </Card>
    </div>
  );
}
