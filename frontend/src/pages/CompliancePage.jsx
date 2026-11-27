import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { ShieldCheck, Info, ExternalLink, ArrowRight, Search } from 'lucide-react';
import { analysisApi } from '../api/analysis.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card } from '../components/ui/Card.jsx';
import { StatusChip } from '../components/ui/StatusChip.jsx';
import { Skeleton, SkeletonTable } from '../components/ui/Skeleton.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { formatNumber, formatPercent, formatMonth } from '../utils/formatters.js';

const STATUS_COLORS = {
  positive: '#B4532A',
  neutral: '#8A8F94',
  negative: '#1F6F4A'
};

function CustomBarTooltip({ active, payload, label }) {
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
        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: '14px', color: 'var(--ink)' }}>
          <span style={{ color: 'var(--ink-muted)' }}>{p.name}:</span>
          <span className="mono" style={{ fontWeight: 600 }}>
            {formatNumber(p.value, 2)} kg/u
          </span>
        </div>
      ))}
    </div>
  );
}

function CustomPieTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0];
  return (
    <div
      style={{
        backgroundColor: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-sm)',
        padding: '6px 10px',
        fontSize: '12px'
      }}
    >
      <div style={{ fontWeight: 600, color: d.payload.color || 'var(--ink)' }}>
        {d.name}: {formatNumber(d.value)} records ({d.payload.pct}%)
      </div>
    </div>
  );
}

export function CompliancePage() {
  const navigate = useNavigate();

  const [complianceData, setComplianceData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchCompliance = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await analysisApi.getCompliance();
      setComplianceData(res);
    } catch (err) {
      console.error('[CompliancePage] Fetch failed:', err);
      setError(err.message || 'Failed to load compliance data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompliance();
  }, []);

  const sectors = complianceData?.sectors || [];
  const industries = complianceData?.industries || [];
  const recordTotal = sectors.reduce((sum, sector) => sum + (sector.total_records || 0), 0);

  // Compute aggregate donut totals
  const donutData = useMemo(() => {
    let positive = 0;
    let neutral = 0;
    let negative = 0;

    sectors.forEach((s) => {
      positive += s.positive_count || 0;
      neutral += s.neutral_count || 0;
      negative += s.negative_count || 0;
    });

    const total = positive + neutral + negative || 1;

    return [
      { name: 'Carbon Positive (> +5%)', value: positive, color: STATUS_COLORS.positive, pct: ((positive / total) * 100).toFixed(1) },
      { name: 'Carbon Neutral (±5%)', value: neutral, color: STATUS_COLORS.neutral, pct: ((neutral / total) * 100).toFixed(1) },
      { name: 'Carbon Negative (< -5%)', value: negative, color: STATUS_COLORS.negative, pct: ((negative / total) * 100).toFixed(1) }
    ];
  }, [sectors]);

  // Bar chart dataset: avg intensity vs sector benchmark
  const barChartData = useMemo(() => {
    return sectors.map((s) => ({
      sector: s.sector,
      avg_intensity: s.avg_intensity || 0,
      benchmark_intensity: s.benchmark_intensity || 0
    }));
  }, [sectors]);

  // Filtered industries list
  const filteredIndustries = useMemo(() => {
    if (!searchTerm.trim()) return industries;
    const q = searchTerm.toLowerCase();
    return industries.filter(
      (ind) =>
        ind.industry_name.toLowerCase().includes(q) ||
        ind.industry_id.toLowerCase().includes(q) ||
        ind.sector.toLowerCase().includes(q) ||
        ind.state.toLowerCase().includes(q)
    );
  }, [industries, searchTerm]);

  return (
    <div>
      <PageHeader
        title="Sector Benchmarks & Compliance Classification"
        subtitle="Operational intensity categorized against median peer benchmarks using standard ±5% Carbon Neutral bounds."
      />

      {/* One-line Rule Notice Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '10px 14px',
          backgroundColor: 'var(--surface-subtle)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          marginBottom: '20px',
          fontSize: '12px',
          color: 'var(--ink)'
        }}
      >
        <Info size={15} color="var(--accent)" style={{ flexShrink: 0 }} />
        <div>
          <span>
            <strong>Classification Rule:</strong> Facilities with operational intensity within <strong>±5%</strong> of their sector median are classified as <strong>Carbon Neutral</strong>; above +5% as <strong>Carbon Positive</strong>; below -5% as <strong>Carbon Negative</strong>.
          </span>
          <span style={{ display: 'block', color: 'var(--ink-muted)', marginTop: '2px', fontStyle: 'italic' }}>
            Notice: Analytical compliance proxy, not a legal or statutory determination.
          </span>
        </div>
      </div>

      {loading ? (
        <div>
          <Skeleton height={240} style={{ marginBottom: '20px' }} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginBottom: '20px' }}>
            <Skeleton height={260} />
            <Skeleton height={260} />
          </div>
          <SkeletonTable rows={8} />
        </div>
      ) : error ? (
        <ErrorState title="Failed to load compliance records" message={error} onRetry={fetchCompliance} />
      ) : (
        <>
          {/* Sector Benchmark Table */}
          <Card padding="0" style={{ overflow: 'hidden', marginBottom: '24px' }}>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>
              Sector Baseline Benchmarks & Historical Distribution
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--surface-subtle)', borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Sector</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>Median Intensity (kg/u)</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>Median Renewable (%)</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--status-positive)', textAlign: 'right' }}>Positive (&gt;+5%)</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--status-neutral)', textAlign: 'right' }}>Neutral (±5%)</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--status-negative)', textAlign: 'right' }}>Negative (&lt;-5%)</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>Avg Intensity</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>Records</th>
                  </tr>
                </thead>
                <tbody>
                  {sectors.map((s) => (
                    <tr
                      key={s.sector}
                      style={{ borderBottom: '1px solid var(--border)' }}
                    >
                      <td style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink)' }}>{s.sector}</td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 600 }}>
                        {formatNumber(s.benchmark_intensity, 2)}
                      </td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right' }}>
                        {formatPercent((s.median_renewable || 0) * 100, 1)}
                      </td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right', color: 'var(--status-positive)', fontWeight: 600 }}>
                        {formatNumber(s.positive_count)}
                      </td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right', color: 'var(--status-neutral)' }}>
                        {formatNumber(s.neutral_count)}
                      </td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right', color: 'var(--status-negative)', fontWeight: 600 }}>
                        {formatNumber(s.negative_count)}
                      </td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right' }}>
                        {formatNumber(s.avg_intensity, 2)}
                      </td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right', color: 'var(--ink-muted)' }}>
                        {formatNumber(s.total_records)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Grid: Bar Chart & Donut Chart */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))',
              gap: '20px',
              marginBottom: '24px'
            }}
          >
            {/* Bar Chart: Average Intensity vs Benchmark */}
            <Card padding="18px 20px">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>
                    Sector Average Intensity vs Median Benchmark
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                    Comparing dataset mean intensity against sector median baseline (kg CO2e/unit).
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: 'var(--ink-muted)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ width: '8px', height: '8px', backgroundColor: 'var(--ink)' }} /> Average
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ width: '8px', height: '8px', backgroundColor: 'var(--accent)' }} /> Benchmark
                  </span>
                </div>
              </div>

              <div style={{ height: '260px', width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barChartData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="sector" stroke="var(--ink-muted)" fontSize={10} interval={0} angle={-15} textAnchor="end" />
                    <YAxis stroke="var(--ink-muted)" fontSize={11} tickFormatter={(v) => formatNumber(v, 0)} />
                    <Tooltip content={<CustomBarTooltip />} />
                    <Bar dataKey="avg_intensity" name="Average Intensity" fill="var(--ink)" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="benchmark_intensity" name="Median Benchmark" fill="var(--accent)" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Donut Chart: Class Distribution */}
            <Card padding="18px 20px">
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
                Operational Classification Distribution
              </div>
              <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginBottom: '14px' }}>
                Dataset-wide breakdown across {formatNumber(recordTotal)} monitored operational periods.
              </div>

              <div style={{ height: '260px', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={88}
                      paddingAngle={2}
                    >
                      {donutData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} stroke="var(--surface)" strokeWidth={1.5} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomPieTooltip />} />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      formatter={(val, entry) => (
                        <span style={{ fontSize: '11px', color: 'var(--ink)' }}>{val}</span>
                      )}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Industries Latest Status Table */}
          <Card padding="0" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)' }}>
                  Facility Latest Operational Compliance
                </div>
                <div style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>
                  Most recent reported status and delta vs baseline benchmark per facility.
                </div>
              </div>

              <div style={{ position: 'relative' }}>
                <Search size={13} color="var(--ink-muted)" style={{ position: 'absolute', left: '8px', top: '8px' }} />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter facilities..."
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

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--surface-subtle)', borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Facility Name</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Sector</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>State</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Latest Period</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>Intensity</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>Benchmark</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>Delta %</th>
                    <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredIndustries.map((ind) => (
                    <tr
                      key={ind.industry_id}
                      onClick={() => navigate(`/industries/${ind.industry_id}`)}
                      style={{
                        borderBottom: '1px solid var(--border)',
                        cursor: 'pointer',
                        transition: 'background-color 120ms'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--surface-subtle)')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      <td style={{ padding: '10px 14px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          {ind.industry_name} <ExternalLink size={11} />
                        </div>
                        <div className="mono" style={{ fontSize: '10px', color: 'var(--ink-muted)' }}>
                          {ind.industry_id}
                        </div>
                      </td>
                      <td style={{ padding: '10px 14px', color: 'var(--ink)' }}>{ind.sector}</td>
                      <td style={{ padding: '10px 14px', color: 'var(--ink-muted)' }}>{ind.state}</td>
                      <td style={{ padding: '10px 14px', color: 'var(--ink)' }}>{formatMonth(ind.latest_month)}</td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 600 }}>
                        {formatNumber(ind.intensity, 2)}
                      </td>
                      <td className="mono" style={{ padding: '10px 14px', textAlign: 'right', color: 'var(--ink-muted)' }}>
                        {formatNumber(ind.benchmark_intensity, 2)}
                      </td>
                      <td
                        className="mono"
                        style={{
                          padding: '10px 14px',
                          textAlign: 'right',
                          fontWeight: 600,
                          color: (ind.delta_pct || 0) > 0.05 ? 'var(--status-positive)' : (ind.delta_pct || 0) < -0.05 ? 'var(--status-negative)' : 'var(--status-neutral)'
                        }}
                      >
                        {formatPercent((ind.delta_pct || 0) * 100, 1)}
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        <StatusChip status={ind.compliance_status} size="small" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
