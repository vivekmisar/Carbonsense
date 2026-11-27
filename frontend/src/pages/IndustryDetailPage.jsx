import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Brush,
  ReferenceLine,
  ReferenceArea
} from 'recharts';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Users,
  MapPin,
  Tag,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles,
  Zap,
  Flame,
  Check,
  ChevronRight
} from 'lucide-react';
import { analysisApi } from '../api/analysis.js';
import { recommendationsApi } from '../api/recommendations.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card } from '../components/ui/Card.jsx';
import { KpiCard } from '../components/ui/KpiCard.jsx';
import { StatusChip } from '../components/ui/StatusChip.jsx';
import { SeverityChip } from '../components/ui/SeverityChip.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Skeleton, SkeletonTable } from '../components/ui/Skeleton.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { formatNumber, formatCurrency, formatPercent, formatMonth } from '../utils/formatters.js';

const SOURCE_COLORS = {
  electricity: '#1F6F4A',
  diesel: '#6B7280',
  coal: '#1F2937',
  lpg: '#C08A1E'
};

const SEVERITY_COLORS = {
  High: '#B4532A',
  Medium: '#C08A1E',
  Low: '#8A8F94'
};

function CustomChartTooltip({ active, payload, label, unit = '' }) {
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
      <div style={{ fontWeight: 600, color: 'var(--ink)', marginBottom: '6px' }}>
        {label}
      </div>
      {payload.map((p, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            color: 'var(--ink)',
            marginBottom: i < payload.length - 1 ? '3px' : '0'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: p.color || p.stroke || p.fill
              }}
            />
            <span style={{ color: 'var(--ink-muted)' }}>{p.name}:</span>
          </span>
          <span className="mono" style={{ fontWeight: 600 }}>
            {typeof p.value === 'number' ? formatNumber(p.value, 2) : p.value} {unit}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Custom dot renderer for Chart A:
 * - Predicted anomalies (payload.anomaly?.flag === 1): filled dot colored by severity (High/Med/Low)
 * - Ground truth anomalies (payload.label_anomaly_flag === 1): outer hollow ring
 */
function AnomalyDot(props) {
  const { cx, cy, payload } = props;
  if (!payload || cx === undefined || cy === undefined) return null;

  const isPredicted = payload.anomaly && payload.anomaly.flag === 1;
  const isGroundTruth = payload.label_anomaly_flag === 1;

  if (!isPredicted && !isGroundTruth) {
    return null;
  }

  const sev = payload.anomaly?.severity || 'Low';
  const dotColor = SEVERITY_COLORS[sev] || SEVERITY_COLORS.Low;

  return (
    <g key={`anomaly-dot-${payload.month}`}>
      {/* Outer hollow ring for ground-truth labeled anomaly */}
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
      {/* Filled circle for model predicted anomaly */}
      {isPredicted ? (
        <circle
          cx={cx}
          cy={cy}
          r={4.5}
          fill={dotColor}
          stroke="var(--surface)"
          strokeWidth={1.5}
        />
      ) : (
        /* False negative: ground truth only */
        <circle
          cx={cx}
          cy={cy}
          r={2.5}
          fill="#B4532A"
        />
      )}
    </g>
  );
}

export function IndustryDetailPage() {
  const { id } = useParams();

  const [data, setData] = useState(null);
  const [recStatuses, setRecStatuses] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedMonth, setSelectedMonth] = useState(null);
  const [showOnlyFlagged, setShowOnlyFlagged] = useState(true);
  const [updatingRecId, setUpdatingRecId] = useState(null);

  const fetchIndustryData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [detailRes, recRes] = await Promise.all([
        analysisApi.getIndustry(id),
        recommendationsApi.getRecommendations({ industry_id: id, limit: 200 }).catch(() => ({ data: [] }))
      ]);

      setData(detailRes);

      // Map existing recommendation statuses
      const statusMap = {};
      if (recRes && recRes.data) {
        recRes.data.forEach((r) => {
          statusMap[r.rec_id] = r.status;
        });
      }
      setRecStatuses(statusMap);

      // Auto-select latest flagged month, or latest month with recommendations, or latest month overall
      const series = detailRes.monthly_series || [];
      const flagged = series.filter((m) => m.anomaly?.flag === 1);
      if (flagged.length > 0) {
        setSelectedMonth(flagged[flagged.length - 1].month);
      } else if (series.length > 0) {
        setSelectedMonth(series[series.length - 1].month);
      }
    } catch (err) {
      console.error('[IndustryDetailPage] Fetch failed:', err);
      setError(err.message || `Failed to load details for industry ${id}`);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchIndustryData();
  }, [fetchIndustryData]);

  // Handle recommendation review status update
  const handleStatusChange = async (recId, newStatus) => {
    try {
      setUpdatingRecId(recId);
      await recommendationsApi.patchStatus(recId, newStatus);
      setRecStatuses((prev) => ({
        ...prev,
        [recId]: newStatus
      }));
    } catch (err) {
      console.error('[IndustryDetailPage] Status update failed:', err);
      alert(`Failed to update recommendation status: ${err.message}`);
    } finally {
      setUpdatingRecId(null);
    }
  };

  const industry = data?.industry;
  const latestStatus = data?.latest_status;
  const monthlySeries = data?.monthly_series || [];

  // Chart dataset with flattened values for Recharts
  const chartData = useMemo(() => {
    return monthlySeries.map((d) => ({
      month: d.month,
      total_emissions: d.emissions_t?.total || 0,
      electricity: d.emissions_t?.electricity || 0,
      diesel: d.emissions_t?.diesel || 0,
      coal: d.emissions_t?.coal || 0,
      lpg: d.emissions_t?.lpg || 0,
      intensity: d.intensity || 0,
      benchmark_intensity: d.benchmark_intensity || 0,
      upper_tolerance: Number(((d.benchmark_intensity || 0) * 1.05).toFixed(2)),
      lower_tolerance: Number(((d.benchmark_intensity || 0) * 0.95).toFixed(2)),
      renewable_pct: Number(((d.renewable_energy_ratio || 0) * 100).toFixed(1)),
      anomaly: d.anomaly,
      dominant_source: d.dominant_source,
      label_anomaly_flag: d.label_anomaly_flag,
      compliance_status: d.compliance_status
    }));
  }, [monthlySeries]);

  // Sector benchmark for Chart C band shading
  const benchmarkIntensity = latestStatus?.benchmark_intensity || 0;
  const bandLower = Number((benchmarkIntensity * 0.95).toFixed(2));
  const bandUpper = Number((benchmarkIntensity * 1.05).toFixed(2));

  // Filtered anomalies table records
  const tableRecords = useMemo(() => {
    if (!showOnlyFlagged) return monthlySeries;
    return monthlySeries.filter((r) => r.anomaly?.flag === 1);
  }, [monthlySeries, showOnlyFlagged]);

  // Selected month record and recommendations
  const activeMonthRecord = useMemo(() => {
    if (!selectedMonth) return null;
    return monthlySeries.find((r) => r.month === selectedMonth) || null;
  }, [monthlySeries, selectedMonth]);

  // Recommendations for the active month
  const activeRecommendations = useMemo(() => {
    if (!activeMonthRecord) return [];
    if (activeMonthRecord.recommendations && activeMonthRecord.recommendations.length > 0) {
      return activeMonthRecord.recommendations;
    }
    // Fallback: look up in recommendations_by_month
    const group = (data?.recommendations_by_month || []).find((g) => g.month === activeMonthRecord.month);
    return group?.recommendations || [];
  }, [activeMonthRecord, data]);

  if (loading) {
    return (
      <div>
        <div style={{ marginBottom: '14px' }}>
          <Skeleton height={20} width={130} />
        </div>
        <Skeleton height={50} style={{ marginBottom: '24px' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '14px', marginBottom: '24px' }}>
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} height={88} />
          ))}
        </div>
        <Skeleton height={320} style={{ marginBottom: '24px' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginBottom: '24px' }}>
          <Skeleton height={260} />
          <Skeleton height={260} />
        </div>
        <SkeletonTable rows={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <div style={{ marginBottom: '14px' }}>
          <Link to="/industries" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
            <ArrowLeft size={13} /> Back to Facilities
          </Link>
        </div>
        <ErrorState
          title={`Failed to load facility ${id}`}
          message={error}
          onRetry={fetchIndustryData}
        />
      </div>
    );
  }

  if (!industry) {
    return (
      <div>
        <div style={{ marginBottom: '14px' }}>
          <Link to="/industries" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
            <ArrowLeft size={13} /> Back to Facilities
          </Link>
        </div>
        <EmptyState
          icon={<Building2 size={32} color="var(--ink-muted)" />}
          title="Facility Not Found"
          description={`Facility '${id}' does not exist in the database or has not been analyzed yet.`}
          action={
            <Link to="/industries">
              <Button size="small">Return to Directory</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div>
      {/* Back Link */}
      <div style={{ marginBottom: '12px' }}>
        <Link
          to="/industries"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '12px',
            fontWeight: 500,
            color: 'var(--ink-muted)',
            textDecoration: 'none'
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--accent)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--ink-muted)')}
        >
          <ArrowLeft size={13} /> Back to Facilities Directory
        </Link>
      </div>

      {/* Facility Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '20px',
          paddingBottom: '16px',
          borderBottom: '1px solid var(--border)'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <h1
              style={{
                fontSize: '22px',
                fontWeight: 600,
                color: 'var(--ink)',
                letterSpacing: '-0.02em',
                margin: 0
              }}
            >
              {industry.industry_name}
            </h1>
            <span
              className="mono"
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--surface-subtle)',
                color: 'var(--ink-muted)',
                border: '1px solid var(--border)'
              }}
            >
              {industry.industry_id}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '13px', color: 'var(--ink-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Tag size={13} /> Sector: <strong style={{ color: 'var(--ink)' }}>{industry.sector}</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <MapPin size={13} /> State: <strong style={{ color: 'var(--ink)' }}>{industry.state}</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Users size={13} /> Employees: <strong className="mono" style={{ color: 'var(--ink)' }}>{formatNumber(industry.employees)}</strong>
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <StatusChip status={latestStatus?.compliance_status} showThreshold={true} />
        </div>
      </div>

      {/* KPI Row (5 cards) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '14px',
          marginBottom: '24px'
        }}
      >
        <KpiCard
          label="Latest Emissions"
          numericValue={latestStatus?.latest_emissions_t}
          unit="tCO2e"
          decimals={1}
          helpText={`Reported ${formatMonth(latestStatus?.month)}`}
        />

        <KpiCard
          label="Carbon Intensity"
          numericValue={latestStatus?.intensity}
          unit="kg/unit"
          decimals={2}
          helpText={`Sector benchmark: ${formatNumber(latestStatus?.benchmark_intensity, 1)}`}
        />

        <KpiCard
          label="Delta vs Benchmark"
          value={formatPercent((latestStatus?.delta_pct || 0) * 100, 1)}
          deltaType={
            (latestStatus?.delta_pct || 0) > 0.05
              ? 'positive'
              : (latestStatus?.delta_pct || 0) < -0.05
              ? 'negative'
              : 'neutral'
          }
          helpText="Classification tolerance ±5%"
        />

        <Card padding="14px 16px">
          <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)', marginBottom: '8px' }}>
            Compliance Status
          </div>
          <div style={{ display: 'flex', alignItems: 'center', height: '36px' }}>
            <StatusChip status={latestStatus?.compliance_status} size="medium" />
          </div>
          <div style={{ fontSize: '11px', color: 'var(--ink-muted)', marginTop: '4px' }}>
            Latest operational period
          </div>
        </Card>

        <KpiCard
          label="Anomalies Flagged"
          numericValue={latestStatus?.anomalies_count}
          unit={`/ ${monthlySeries.length} mos`}
          decimals={0}
          deltaType={latestStatus?.anomalies_count > 0 ? 'positive' : 'neutral'}
          helpText={`${formatNumber(((latestStatus?.anomalies_count || 0) / (monthlySeries.length || 1)) * 100, 1)}% of historical periods`}
        />
      </div>

      {/* Chart A (Wide): Emissions over time with predicted & ground-truth anomalies + Brush */}
      <Card padding="18px 20px" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>
              Chart A: Emissions Trajectory & Anomaly Detections (tCO2e)
            </div>
            <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '2px' }}>
              Historical multi-year emissions. Dots indicate anomalies flagged by Isolation Forest; rings indicate ground-truth evaluation labels.
            </div>
          </div>

          {/* Visual Legend */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '11px', color: 'var(--ink-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '14px', height: '2px', backgroundColor: 'var(--ink)' }} />
              <span>Emissions (t)</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: SEVERITY_COLORS.High }} />
              <span>High Sev</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: SEVERITY_COLORS.Medium }} />
              <span>Med Sev</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: SEVERITY_COLORS.Low }} />
              <span>Low Sev</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span
                style={{
                  width: '9px',
                  height: '9px',
                  borderRadius: '50%',
                  border: '1.5px solid #B4532A',
                  backgroundColor: 'transparent'
                }}
              />
              <span>Ground Truth</span>
            </span>
          </div>
        </div>

        <div style={{ height: '300px', width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" stroke="var(--ink-muted)" fontSize={11} tickMargin={6} />
              <YAxis stroke="var(--ink-muted)" fontSize={11} tickFormatter={(v) => `${formatNumber(v, 0)}t`} />
              <Tooltip content={<CustomChartTooltip unit="tCO2e" />} />
              <Line
                type="monotone"
                dataKey="total_emissions"
                name="Total Emissions"
                stroke="var(--ink)"
                strokeWidth={1.75}
                dot={<AnomalyDot />}
                activeDot={{ r: 5, stroke: 'var(--ink)', strokeWidth: 1.5, fill: 'var(--surface)' }}
              />
              <Brush
                dataKey="month"
                height={26}
                stroke="var(--border)"
                fill="var(--surface-subtle)"
                tickFormatter={(v) => v}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Grid: Chart B (Stacked Area by Source) & Chart C (Intensity vs Benchmark with ±5% Band) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))',
          gap: '20px',
          marginBottom: '20px'
        }}
      >
        {/* Chart B: Stacked area by source */}
        <Card padding="18px 20px">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>
                Chart B: Emissions by Source Breakdown
              </div>
              <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                Operational source contribution stacked over time (tCO2e).
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', fontSize: '11px', color: 'var(--ink-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '8px', backgroundColor: SOURCE_COLORS.coal }} /> Coal
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '8px', backgroundColor: SOURCE_COLORS.electricity }} /> Elec
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '8px', backgroundColor: SOURCE_COLORS.diesel }} /> Diesel
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '8px', backgroundColor: SOURCE_COLORS.lpg }} /> LPG
              </span>
            </div>
          </div>

          <div style={{ height: '260px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" stroke="var(--ink-muted)" fontSize={11} tickMargin={6} />
                <YAxis stroke="var(--ink-muted)" fontSize={11} tickFormatter={(v) => `${formatNumber(v, 0)}t`} />
                <Tooltip content={<CustomChartTooltip unit="tCO2e" />} />
                <Area
                  type="monotone"
                  dataKey="coal"
                  stackId="source_stack"
                  stroke={SOURCE_COLORS.coal}
                  fill={SOURCE_COLORS.coal}
                  fillOpacity={0.8}
                  name="Coal"
                />
                <Area
                  type="monotone"
                  dataKey="electricity"
                  stackId="source_stack"
                  stroke={SOURCE_COLORS.electricity}
                  fill={SOURCE_COLORS.electricity}
                  fillOpacity={0.8}
                  name="Electricity"
                />
                <Area
                  type="monotone"
                  dataKey="diesel"
                  stackId="source_stack"
                  stroke={SOURCE_COLORS.diesel}
                  fill={SOURCE_COLORS.diesel}
                  fillOpacity={0.8}
                  name="Diesel"
                />
                <Area
                  type="monotone"
                  dataKey="lpg"
                  stackId="source_stack"
                  stroke={SOURCE_COLORS.lpg}
                  fill={SOURCE_COLORS.lpg}
                  fillOpacity={0.8}
                  name="LPG"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Chart C: Intensity vs Benchmark (dashed line) with ±5% Band Shading */}
        <Card padding="18px 20px">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>
                Chart C: Carbon Intensity vs Benchmark
              </div>
              <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                Unit intensity against sector median with ±5% Carbon Neutral tolerance band.
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: 'var(--ink-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '12px', height: '2px', backgroundColor: 'var(--ink)' }} /> Facility
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '12px', height: '1px', borderTop: '2px dashed #8A8F94' }} /> Benchmark
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '10px', height: '10px', backgroundColor: 'var(--accent-subtle)', border: '1px solid var(--accent)' }} /> ±5% Band
              </span>
            </div>
          </div>

          <div style={{ height: '260px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" stroke="var(--ink-muted)" fontSize={11} tickMargin={6} />
                <YAxis
                  stroke="var(--ink-muted)"
                  fontSize={11}
                  domain={['dataMin - 10', 'dataMax + 10']}
                  tickFormatter={(v) => `${formatNumber(v, 0)}`}
                />
                <Tooltip content={<CustomChartTooltip unit="kg/unit" />} />

                {/* Neutral Band Shading (±5%) */}
                {benchmarkIntensity > 0 && (
                  <ReferenceArea
                    y1={bandLower}
                    y2={bandUpper}
                    fill="var(--accent-subtle)"
                    fillOpacity={0.6}
                    stroke="none"
                  />
                )}

                {/* Benchmark Reference Line (dashed) */}
                <ReferenceLine
                  y={benchmarkIntensity}
                  stroke="#8A8F94"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                />

                <Line
                  type="monotone"
                  dataKey="intensity"
                  name="Facility Intensity"
                  stroke="var(--ink)"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: 'var(--ink)' }}
                />
                <Line
                  type="monotone"
                  dataKey="benchmark_intensity"
                  name="Sector Benchmark"
                  stroke="#8A8F94"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Grid: Chart D (Renewable Ratio over time) + Facility Summary Card */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))',
          gap: '20px',
          marginBottom: '28px'
        }}
      >
        {/* Chart D: Renewable Ratio */}
        <Card padding="18px 20px">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>
                Chart D: Renewable Energy Adoption Trajectory
              </div>
              <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                Share of electricity consumption sourced from onsite solar, wind, or grid green tariffs.
              </div>
            </div>
            <span className="mono" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--accent)' }}>
              Latest: {formatPercent(((latestStatus?.renewable_energy_ratio || chartData[chartData.length - 1]?.renewable_pct / 100) || 0) * 100, 1)}
            </span>
          </div>

          <div style={{ height: '200px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" stroke="var(--ink-muted)" fontSize={11} tickMargin={6} />
                <YAxis
                  stroke="var(--ink-muted)"
                  fontSize={11}
                  domain={[0, 'auto']}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip content={<CustomChartTooltip unit="%" />} />
                <Area
                  type="monotone"
                  dataKey="renewable_pct"
                  name="Renewable Share"
                  stroke="var(--accent)"
                  fill="var(--accent-subtle)"
                  fillOpacity={0.7}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Facility Historical Performance Summary */}
        <Card padding="18px 20px">
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
            Longitudinal Assessment Summary
          </div>
          <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginBottom: '16px' }}>
            Automated M1-M4 modeling observations for {industry.industry_name}.
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', backgroundColor: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)' }}>
              <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>Historical Monitoring Span:</span>
              <span className="mono" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)' }}>
                {monthlySeries.length} months ({monthlySeries[0]?.month} — {monthlySeries[monthlySeries.length - 1]?.month})
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', backgroundColor: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)' }}>
              <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>Primary Energy Driver:</span>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)', textTransform: 'capitalize' }}>
                {latestStatus?.dominant_source || chartData[chartData.length - 1]?.dominant_source || 'Coal'}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', backgroundColor: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)' }}>
              <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>Isolation Forest Flag Rate:</span>
              <span className="mono" style={{ fontSize: '12px', fontWeight: 600, color: (latestStatus?.anomalies_count || 0) > 0 ? 'var(--status-positive)' : 'var(--ink)' }}>
                {latestStatus?.anomalies_count || 0} flagged ({formatNumber(((latestStatus?.anomalies_count || 0) / (monthlySeries.length || 1)) * 100, 1)}%)
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', backgroundColor: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)' }}>
              <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>Current Decarbonization Scope:</span>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--accent)' }}>
                {activeRecommendations.length > 0 ? `${activeRecommendations.length} active opportunities` : 'Routine monitoring'}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Section: Anomaly Table and Recommendation Triage */}
      <div style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ fontSize: '16px', fontWeight: 600, color: 'var(--ink)' }}>
              Operational Anomalies & Decarbonization Triage
            </div>
            <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '2px' }}>
              Select an operational month to inspect Isolation Forest features and review mitigation recommendations.
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>Display:</span>
            <button
              onClick={() => setShowOnlyFlagged(true)}
              style={{
                padding: '4px 10px',
                fontSize: '11px',
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: showOnlyFlagged ? 'var(--ink)' : 'var(--surface)',
                color: showOnlyFlagged ? 'var(--surface)' : 'var(--ink)',
                border: '1px solid var(--border)',
                cursor: 'pointer'
              }}
            >
              Flagged Only ({monthlySeries.filter((r) => r.anomaly?.flag === 1).length})
            </button>
            <button
              onClick={() => setShowOnlyFlagged(false)}
              style={{
                padding: '4px 10px',
                fontSize: '11px',
                fontWeight: 600,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: !showOnlyFlagged ? 'var(--ink)' : 'var(--surface)',
                color: !showOnlyFlagged ? 'var(--surface)' : 'var(--ink)',
                border: '1px solid var(--border)',
                cursor: 'pointer'
              }}
            >
              All Periods ({monthlySeries.length})
            </button>
          </div>
        </div>

        {/* Anomaly Table */}
        <Card padding="0" style={{ overflow: 'hidden', marginBottom: '20px' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--surface-subtle)', borderBottom: '1px solid var(--border)' }}>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', width: '40px' }}></th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Month</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>E_total (t)</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>Intensity</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>z-score</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Severity</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)' }}>Dominant Source</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'right' }}>IF Score</th>
                  <th style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'center' }}>Label Match</th>
                </tr>
              </thead>
              <tbody>
                {tableRecords.length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ padding: '32px', textAlign: 'center', color: 'var(--ink-muted)' }}>
                      No anomaly records found for this view.
                    </td>
                  </tr>
                ) : (
                  tableRecords.map((r) => {
                    const isSelected = selectedMonth === r.month;
                    const isFlagged = r.anomaly?.flag === 1;
                    const isGroundTruth = r.label_anomaly_flag === 1;

                    // Compute confusion match
                    let matchBadge = 'TN';
                    let matchColor = 'var(--ink-muted)';
                    if (isFlagged && isGroundTruth) {
                      matchBadge = 'TP';
                      matchColor = 'var(--status-positive)';
                    } else if (isFlagged && !isGroundTruth) {
                      matchBadge = 'FP';
                      matchColor = 'var(--severity-medium)';
                    } else if (!isFlagged && isGroundTruth) {
                      matchBadge = 'FN';
                      matchColor = 'var(--severity-high)';
                    }

                    return (
                      <tr
                        key={r.month}
                        onClick={() => setSelectedMonth(r.month)}
                        style={{
                          borderBottom: '1px solid var(--border)',
                          cursor: 'pointer',
                          backgroundColor: isSelected
                            ? 'var(--accent-subtle)'
                            : isFlagged
                            ? 'rgba(180, 83, 42, 0.03)'
                            : 'transparent',
                          transition: 'background-color 150ms'
                        }}
                      >
                        <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                          {isSelected && <ChevronRight size={14} color="var(--accent)" />}
                        </td>
                        <td style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--ink)' }}>
                          {formatMonth(r.month)}
                        </td>
                        <td className="mono" style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 500 }}>
                          {formatNumber(r.emissions_t?.total, 2)}
                        </td>
                        <td className="mono" style={{ padding: '10px 14px', textAlign: 'right' }}>
                          {formatNumber(r.intensity, 2)}
                        </td>
                        <td className="mono" style={{ padding: '10px 14px', textAlign: 'right', color: (r.anomaly?.z || 0) >= 1.5 ? 'var(--severity-high)' : 'var(--ink)' }}>
                          {(r.anomaly?.z || 0) > 0 ? `+${(r.anomaly?.z || 0).toFixed(2)}` : (r.anomaly?.z || 0).toFixed(2)}
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          {isFlagged ? (
                            <SeverityChip severity={r.anomaly?.severity || 'Low'} size="small" />
                          ) : (
                            <span style={{ color: 'var(--ink-muted)', fontSize: '11px' }}>Normal</span>
                          )}
                        </td>
                        <td style={{ padding: '10px 14px', textTransform: 'capitalize' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: 500,
                              color: 'var(--ink)'
                            }}
                          >
                            <span
                              style={{
                                width: '6px',
                                height: '6px',
                                borderRadius: '50%',
                                backgroundColor: SOURCE_COLORS[r.dominant_source] || 'var(--ink-muted)'
                              }}
                            />
                            {r.dominant_source || 'coal'}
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
                              backgroundColor: 'var(--surface)',
                              border: '1px solid var(--border)',
                              color: matchColor
                            }}
                          >
                            {matchBadge}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Selected Month Recommendation Cards */}
        {selectedMonth && (
          <div style={{ marginTop: '24px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
                marginBottom: '14px',
                paddingBottom: '8px',
                borderBottom: '1px solid var(--border)'
              }}
            >
              <div>
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Sparkles size={16} color="var(--accent)" />
                  Decarbonization Opportunities: {formatMonth(selectedMonth)}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                  Targeted mitigation measures calculated from operational parameters and energy tariffs.
                </div>
              </div>

              {activeMonthRecord && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <StatusChip status={activeMonthRecord.compliance_status} size="small" />
                  {activeMonthRecord.anomaly?.flag === 1 && (
                    <SeverityChip severity={activeMonthRecord.anomaly?.severity} size="small" />
                  )}
                </div>
              )}
            </div>

            {activeRecommendations.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 size={32} color="var(--accent)" />}
                title="No Interventions Triggered"
                description={`Month ${formatMonth(selectedMonth)} is within normal compliance boundaries with no anomaly flags. Recommendations trigger when an operational month is flagged or Carbon Positive.`}
              />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
                {activeRecommendations.map((rec) => {
                  const recId = rec.rec_id || `${industry.industry_id}|${selectedMonth}|${rec.rule_id}`;
                  const currentStatus = recStatuses[recId] || 'open';
                  const isUpdating = updatingRecId === recId;

                  return (
                    <Card key={rec.rule_id || recId} padding="16px 18px" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div>
                        {/* Header: Fuel Source Tag & Assumption-Based badge */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '2px 8px',
                              fontSize: '11px',
                              fontWeight: 600,
                              textTransform: 'uppercase',
                              letterSpacing: '0.04em',
                              borderRadius: 'var(--radius-sm)',
                              backgroundColor: 'var(--surface-subtle)',
                              color: 'var(--ink)',
                              border: '1px solid var(--border)'
                            }}
                          >
                            <span
                              style={{
                                width: '6px',
                                height: '6px',
                                borderRadius: '50%',
                                backgroundColor: SOURCE_COLORS[rec.source] || 'var(--accent)'
                              }}
                            />
                            {rec.source}
                          </span>

                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 500,
                              color: 'var(--ink-muted)',
                              padding: '1px 6px',
                              borderRadius: 'var(--radius-sm)',
                              backgroundColor: 'var(--surface-subtle)',
                              border: '1px solid var(--border)'
                            }}
                          >
                            {rec.confidence || 'assumption-based'}
                          </span>
                        </div>

                        {/* Recommendation Title */}
                        <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)', marginBottom: '14px', lineHeight: 1.4 }}>
                          {rec.title}
                        </div>

                        {/* Metric Row: kg CO2e saved on left, INR saved on right */}
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: '12px',
                            padding: '10px 12px',
                            backgroundColor: 'var(--surface-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            marginBottom: '14px'
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '2px' }}>
                              Est. CO2e Reduction
                            </div>
                            <div className="mono" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--accent)' }}>
                              {formatNumber(rec.co2_kg_saved, 0)} <span style={{ fontSize: '11px', fontWeight: 500, color: 'var(--ink-muted)' }}>kg/mo</span>
                            </div>
                            <div style={{ fontSize: '10px', color: 'var(--ink-muted)' }}>
                              ({formatNumber(rec.co2_kg_saved / 1000, 2)} tCO2e)
                            </div>
                          </div>

                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '2px' }}>
                              Est. Cost Savings
                            </div>
                            <div className="mono" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>
                              {formatCurrency(rec.cost_inr_saved, 0)}
                            </div>
                            <div style={{ fontSize: '10px', color: 'var(--ink-muted)' }}>
                              per month
                            </div>
                          </div>
                        </div>

                        {/* Priority Score & Progress Bar */}
                        <div style={{ marginBottom: '16px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
                            <span style={{ color: 'var(--ink-muted)' }}>Composite Priority Score:</span>
                            <span className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>
                              {(rec.priority || 0).toFixed(2)}
                            </span>
                          </div>
                          <div style={{ width: '100%', height: '6px', backgroundColor: 'var(--border)', borderRadius: '3px', overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${Math.min(Math.max((rec.priority || 0) * 100, 5), 100)}%`,
                                height: '100%',
                                backgroundColor: 'var(--accent)',
                                transition: 'width 250ms ease'
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Workflow Triage Controls */}
                      <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <span style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>Triage Status:</span>
                          <span
                            className="mono"
                            style={{
                              fontSize: '11px',
                              fontWeight: 600,
                              textTransform: 'uppercase',
                              color:
                                currentStatus === 'accepted'
                                  ? 'var(--accent)'
                                  : currentStatus === 'done'
                                  ? 'var(--status-negative)'
                                  : currentStatus === 'dismissed'
                                  ? 'var(--ink-muted)'
                                  : 'var(--severity-medium)'
                            }}
                          >
                            {currentStatus}
                          </span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
                          {['open', 'accepted', 'done', 'dismissed'].map((st) => (
                            <button
                              key={st}
                              disabled={isUpdating}
                              onClick={() => handleStatusChange(recId, st)}
                              style={{
                                padding: '4px 0',
                                fontSize: '10px',
                                fontWeight: 600,
                                textTransform: 'capitalize',
                                borderRadius: 'var(--radius-sm)',
                                border: '1px solid var(--border)',
                                cursor: isUpdating ? 'not-allowed' : 'pointer',
                                backgroundColor: currentStatus === st ? 'var(--ink)' : 'var(--surface)',
                                color: currentStatus === st ? 'var(--surface)' : 'var(--ink)',
                                opacity: isUpdating ? 0.6 : 1,
                                transition: 'all 120ms'
                              }}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}