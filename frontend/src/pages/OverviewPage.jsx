import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import ReactEChartsCore from 'echarts-for-react/lib/core';
import * as echarts from 'echarts/core';
import { LineChart, BarChart, PieChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent, DataZoomComponent, AxisPointerComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { Play, RotateCcw, AlertTriangle, ArrowRight, ShieldAlert, Sparkles } from 'lucide-react';
import { useFilters } from '../context/FilterContext.jsx';
import { analysisApi } from '../api/analysis.js';
import { dataApi } from '../api/data.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card } from '../components/ui/Card.jsx';
import { KpiCard } from '../components/ui/KpiCard.jsx';
import { Button } from '../components/ui/Button.jsx';
import { SeverityChip } from '../components/ui/SeverityChip.jsx';
import { Skeleton, SkeletonTable } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { formatNumber, formatCurrency, formatMonth } from '../utils/formatters.js';

const SECTOR_COLORS = {
  Cement: '#8A6D3B',
  'Chemical / Pharma': '#31708F',
  'Food Processing': '#3C763D',
  'Paper & Pulp': '#A94442',
  'Steel / Iron': '#4B5563',
  Textile: '#1F6F4A'
};

echarts.use([LineChart, BarChart, PieChart, GridComponent, TooltipComponent, LegendComponent, DataZoomComponent, AxisPointerComponent, CanvasRenderer]);

const SOURCE_COLORS = {
  electricity: '#1F6F4A',
  diesel: '#6B7280',
  coal: '#1F2937',
  lpg: '#C08A1E'
};

export function OverviewPage() {
  const { filters, setFilter, refreshMeta } = useFilters();

  const [summary, setSummary] = useState(null);
  const [trendsTotal, setTrendsTotal] = useState([]);
  const [trendsSector, setTrendsSector] = useState([]);
  const [compliance, setCompliance] = useState(null);
  const [anomalies, setAnomalies] = useState([]);
  const [industriesList, setIndustriesList] = useState([]);

  const [trendView, setTrendView] = useState('total'); // 'total' | 'sector'
  const [loading, setLoading] = useState(true);
  const [runningModel, setRunningModel] = useState(false);
  const [error, setError] = useState(null);

  const fetchOverviewData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [sumRes, totalTrendsRes, sectorTrendsRes, compRes, anomRes, indRes] = await Promise.all([
        analysisApi.getSummary(filters),
        analysisApi.getTrends({ ...filters, group_by: 'total' }),
        analysisApi.getTrends({ ...filters, group_by: 'sector' }),
        analysisApi.getCompliance(filters),
        analysisApi.getAnomalies({ ...filters, flagged_only: 'true' }),
        dataApi.getIndustries()
      ]);

      setSummary(sumRes);
      setTrendsTotal(totalTrendsRes?.series || []);
      setTrendsSector(sectorTrendsRes?.series || []);
      setCompliance(compRes);
      setAnomalies(anomRes?.anomalies || []);
      setIndustriesList(indRes?.industries || []);
    } catch (err) {
      console.error('[OverviewPage] Fetch failed:', err);
      setError(err.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchOverviewData();
  }, [fetchOverviewData]);

  const handleRerunAnalysis = async () => {
    try {
      setRunningModel(true);
      await analysisApi.runAnalysis({ contamination: 'matched' });
      await fetchOverviewData();
      await refreshMeta();
    } catch (err) {
      alert(`Model execution failed: ${err.message}`);
    } finally {
      setRunningModel(false);
    }
  };

  if (error) {
    return <ErrorState message={error} onRetry={fetchOverviewData} />;
  }

  const latestRun = summary?.last_run;
  const contaminationStr = typeof latestRun?.contamination_used === 'number'
    ? latestRun.contamination_used.toFixed(4)
    : (latestRun?.contamination_used ?? '—');

  const recordCount = summary?.record_count ?? 0;
  const industryCount = summary?.industry_count ?? 0;

  // Chart 4: Top 8 industries by average intensity vs sector benchmark
  const top8Industries = [...industriesList]
    .filter((ind) => !filters.sector || ind.sector === filters.sector)
    .sort((a, b) => (b.avg_intensity || 0) - (a.avg_intensity || 0))
    .slice(0, 8)
    .map((ind) => ({
      name: ind.industry_name.length > 18 ? `${ind.industry_name.substring(0, 16)}...` : ind.industry_name,
      fullName: ind.industry_name,
      industry_id: ind.industry_id,
      sector: ind.sector,
      avg_intensity: Number((ind.avg_intensity || 0).toFixed(2)),
      benchmark: Number((ind.benchmark_intensity || 0).toFixed(2))
    }));

  // Chart 2: Source share data
  const sourceShareData = summary?.source_share
    ? [
        { name: 'Coal', share: summary.source_share.coal, color: SOURCE_COLORS.coal },
        { name: 'Electricity', share: summary.source_share.electricity, color: SOURCE_COLORS.electricity },
        { name: 'Diesel', share: summary.source_share.diesel, color: SOURCE_COLORS.diesel },
        { name: 'LPG', share: summary.source_share.lpg, color: SOURCE_COLORS.lpg }
      ].sort((a, b) => b.share - a.share)
    : [];

  const trendColors = ['#1F6F4A', '#397C9A', '#C08A1E', '#9A634A', '#75856D', '#6B7280'];
  const trendSeries = trendView === 'total'
    ? [{
        name: 'Total emissions', type: 'line', smooth: 0.28, showSymbol: false,
        lineStyle: { width: 3, color: '#1F6F4A' },
        itemStyle: { color: '#1F6F4A' },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(31,111,74,.22)' }, { offset: 1, color: 'rgba(31,111,74,.015)' }] } },
        data: trendsTotal.map((row) => [row.month, row.emissions_t])
      }]
    : Object.keys(SECTOR_COLORS).filter((sector) => trendsSector.some((row) => row[sector] !== undefined)).map((sector, index) => ({
        name: sector, type: 'line', stack: 'emissions', smooth: 0.25, showSymbol: false,
        lineStyle: { width: 1.5, color: SECTOR_COLORS[sector] || trendColors[index % trendColors.length] },
        itemStyle: { color: SECTOR_COLORS[sector] || trendColors[index % trendColors.length] },
        areaStyle: { opacity: 0.72 },
        data: trendsSector.map((row) => [row.month, row[sector] || 0])
      }));
  const trendOption = {
    animationDuration: 450,
    color: trendColors,
    grid: { left: 58, right: 24, top: trendView === 'sector' ? 48 : 22, bottom: 62 },
    legend: { show: trendView === 'sector', top: 4, left: 'center', type: 'scroll', itemWidth: 10, itemHeight: 8, textStyle: { color: '#59635C', fontSize: 10 } },
    tooltip: { trigger: 'axis', confine: true, backgroundColor: '#17251E', borderWidth: 0, textStyle: { color: '#F8FBF9', fontFamily: 'Inter, sans-serif', fontSize: 12 }, axisPointer: { type: 'line', lineStyle: { color: '#93A99B', type: 'dashed' } }, valueFormatter: (value) => `${formatNumber(value, 1)} tCO2e` },
    xAxis: { type: 'category', boundaryGap: false, axisLine: { lineStyle: { color: '#E3E8E4' } }, axisTick: { show: false }, axisLabel: { color: '#727A75', fontSize: 11, hideOverlap: true, formatter: formatMonth }, data: (trendView === 'total' ? trendsTotal : trendsSector).map((row) => row.month) },
    yAxis: { type: 'value', name: 'tCO2e', nameTextStyle: { color: '#8A928D', fontSize: 10, padding: [0, 0, 0, 10] }, axisLabel: { color: '#727A75', fontSize: 11, formatter: (value) => formatNumber(value, 0) }, axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: '#EDF0ED', type: 'dashed' } } },
    dataZoom: [{ type: 'inside', filterMode: 'none' }, { type: 'slider', height: 18, bottom: 4, borderColor: 'transparent', backgroundColor: '#F2F5F2', fillerColor: 'rgba(31,111,74,.14)', handleStyle: { color: '#1F6F4A' }, textStyle: { color: '#727A75', fontSize: 10 }, labelFormatter: formatMonth }],
    series: trendSeries
  };
  const sourceOption = {
    animationDuration: 450,
    tooltip: { trigger: 'item', confine: true, backgroundColor: '#17251E', borderWidth: 0, textStyle: { color: '#F8FBF9', fontFamily: 'Inter, sans-serif', fontSize: 12 }, formatter: (item) => `${item.name}: ${formatNumber(item.value, 1)}%` },
    legend: { bottom: 0, left: 'center', itemWidth: 10, itemHeight: 10, itemGap: 18, textStyle: { color: '#59635C', fontSize: 11 } },
    series: [{ type: 'pie', radius: ['48%', '72%'], center: ['50%', '43%'], avoidLabelOverlap: true, minAngle: 2, itemStyle: { borderColor: '#FFFFFF', borderWidth: 4, borderRadius: 7 }, label: { show: true, color: '#59635C', fontSize: 11, formatter: '{d}%' }, emphasis: { scale: true, scaleSize: 7 }, data: sourceShareData.map((item) => ({ name: item.name, value: item.share, itemStyle: { color: item.color } })) }]
  };
  const complianceRows = (compliance?.sectors || []).filter((row) => !filters.sector || row.sector === filters.sector);
  const complianceOption = {
    animationDuration: 450,
    grid: { left: 132, right: 22, top: 28, bottom: 24 },
    legend: { top: 0, right: 8, itemWidth: 10, itemHeight: 10, textStyle: { color: '#59635C', fontSize: 10 } },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, confine: true, backgroundColor: '#17251E', borderWidth: 0, textStyle: { color: '#F8FBF9', fontFamily: 'Inter, sans-serif', fontSize: 12 } },
    xAxis: { type: 'value', axisLabel: { color: '#727A75', fontSize: 10 }, splitLine: { lineStyle: { color: '#EDF0ED', type: 'dashed' } }, axisLine: { show: false }, axisTick: { show: false } },
    yAxis: { type: 'category', data: complianceRows.map((row) => row.sector), axisLabel: { color: '#4C554F', fontSize: 10, width: 120, overflow: 'truncate' }, axisLine: { show: false }, axisTick: { show: false } },
    series: [
      { name: 'Carbon positive', type: 'bar', stack: 'compliance', data: complianceRows.map((row) => row.positive_count), itemStyle: { color: '#B4532A' }, barMaxWidth: 19 },
      { name: 'Carbon neutral', type: 'bar', stack: 'compliance', data: complianceRows.map((row) => row.neutral_count), itemStyle: { color: '#A5AAA6' }, barMaxWidth: 19 },
      { name: 'Carbon negative', type: 'bar', stack: 'compliance', data: complianceRows.map((row) => row.negative_count), itemStyle: { color: '#1F6F4A' }, barMaxWidth: 19 }
    ]
  };
  const facilityOption = {
    animationDuration: 450,
    grid: { left: 142, right: 46, top: 12, bottom: 24 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, confine: true, backgroundColor: '#17251E', borderWidth: 0, textStyle: { color: '#F8FBF9', fontFamily: 'Inter, sans-serif', fontSize: 12 }, formatter: (items) => { const row = top8Industries[items?.[0]?.dataIndex]; return row ? `${row.fullName}<br/>${row.sector}<br/>Average: ${formatNumber(row.avg_intensity, 2)} kg/unit<br/>Benchmark: ${formatNumber(row.benchmark, 2)} kg/unit` : ''; } },
    legend: { top: 0, right: 8, textStyle: { color: '#727A75', fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
    xAxis: { type: 'value', axisLabel: { color: '#727A75', fontSize: 10 }, splitLine: { lineStyle: { color: '#EDF0ED', type: 'dashed' } }, axisLine: { show: false }, axisTick: { show: false } },
    yAxis: { type: 'category', inverse: true, data: top8Industries.map((row) => row.name), axisLabel: { color: '#4C554F', fontSize: 11, width: 130, overflow: 'truncate' }, axisLine: { show: false }, axisTick: { show: false } },
    series: [
      { name: 'Average intensity', type: 'bar', data: top8Industries.map((row) => row.avg_intensity), barMaxWidth: 15, itemStyle: { color: '#1F6F4A', borderRadius: [0, 5, 5, 0] } },
      { name: 'Sector benchmark', type: 'bar', data: top8Industries.map((row) => row.benchmark), barMaxWidth: 15, itemStyle: { color: '#B8C9BE', borderRadius: [0, 5, 5, 0] } }
    ]
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Page Header */}
      <PageHeader
        title="Industrial Carbon Accounting Overview"
        subtitle={`Operational footprint, compliance benchmarks, and anomaly alerts across ${formatNumber(industryCount)} monitored facilities in India.`}
      />

      {/* Run strip under header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 16px',
          backgroundColor: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          fontSize: '12px',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <span style={{ color: 'var(--ink-muted)', textTransform: 'uppercase', fontSize: '11px', fontWeight: 600 }}>
              Model Status:{' '}
            </span>
            <span className="mono" style={{ fontWeight: 600, color: 'var(--accent)' }}>
              IsolationForest (c = {contaminationStr})
            </span>
          </div>
          <div>
            <span style={{ color: 'var(--ink-muted)', textTransform: 'uppercase', fontSize: '11px', fontWeight: 600 }}>
              Evaluated Scope:{' '}
            </span>
            <span className="mono" style={{ fontWeight: 600 }}>
              {formatNumber(recordCount)} records ({industryCount} facilities)
            </span>
          </div>
        </div>

        <Button
            size="sm"
            variant="outline"
            onClick={handleRerunAnalysis}
            loading={runningModel}
            icon={<Play size={12} />}
          >
            Re-run Analysis Pipeline
        </Button>
      </div>

      {/* KPI Row (5 cards) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '14px'
        }}
      >
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} height="100px" />)
        ) : (
          <>
            <KpiCard
              label="Total Emissions"
              numericValue={summary?.total_emissions_t || 0}
              decimals={1}
              unit="tCO2e"
              delta={summary?.previous_period?.emissions_delta_pct !== null ? `${summary.previous_period.emissions_delta_pct > 0 ? '+' : ''}${summary.previous_period.emissions_delta_pct}%` : undefined}
              deltaType={summary?.previous_period?.emissions_delta_pct > 0 ? 'positive' : 'negative'}
              deltaLabel="vs prev period"
              helpText="All operational fuels"
            />
            <KpiCard
              label="Average Intensity"
              numericValue={summary?.avg_intensity || 0}
              decimals={2}
              unit="kg/unit"
              delta={summary?.previous_period?.intensity_delta_pct !== null ? `${summary.previous_period.intensity_delta_pct > 0 ? '+' : ''}${summary.previous_period.intensity_delta_pct}%` : undefined}
              deltaType={summary?.previous_period?.intensity_delta_pct > 0 ? 'positive' : 'negative'}
              deltaLabel="vs prev period"
              helpText="Per production volume"
            />
            <KpiCard
              label="Anomalies Flagged"
              numericValue={summary?.anomaly_count || 0}
              unit="records"
              delta={`${summary?.anomaly_pct || 0}%`}
              deltaType="positive"
              deltaLabel="of scope"
              helpText="IsolationForest (z ≥ 1.5)"
            />
            <KpiCard
              label="Carbon Positive"
              numericValue={summary?.compliance_counts?.positive || 0}
              unit="records"
              delta={`${recordCount > 0 ? ((summary?.compliance_counts?.positive / recordCount) * 100).toFixed(1) : 0}%`}
              deltaType="positive"
              deltaLabel="> +5% benchmark"
              helpText="Higher intensity"
            />
            <KpiCard
              label="Available Savings"
              value={`${formatNumber(summary?.savings_available?.co2_kg / 1000, 1)} t / mo`}
              helpText={`${formatCurrency(summary?.savings_available?.cost_inr, 0)} / mo`}
              delta="Top Recs"
              deltaType="negative"
              deltaLabel="latest month"
            />
          </>
        )}
      </div>

      {/* Chart 1: Wide Monthly Emissions Trend */}
      <Card
        title="Monthly Emissions Trend (tCO2e)"
        subtitle="Historical emission trajectory with time range brush and sector composition toggle."
        action={
          <div style={{ display: 'inline-flex', gap: '4px', backgroundColor: 'var(--surface-subtle)', padding: '2px', borderRadius: 'var(--radius-sm)' }}>
            <button
              type="button"
              onClick={() => setTrendView('total')}
              style={{
                padding: '3px 8px',
                fontSize: '11px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '3px',
                cursor: 'pointer',
                backgroundColor: trendView === 'total' ? 'var(--surface)' : 'transparent',
                color: trendView === 'total' ? 'var(--ink)' : 'var(--ink-muted)'
              }}
            >
              Total Footprint
            </button>
            <button
              type="button"
              onClick={() => setTrendView('sector')}
              style={{
                padding: '3px 8px',
                fontSize: '11px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '3px',
                cursor: 'pointer',
                backgroundColor: trendView === 'sector' ? 'var(--surface)' : 'transparent',
                color: trendView === 'sector' ? 'var(--ink)' : 'var(--ink-muted)'
              }}
            >
              By Sector (Stacked)
            </button>
          </div>
        }
      >
        {loading ? (
          <Skeleton height="320px" />
        ) : (
          <ReactEChartsCore echarts={echarts} option={trendOption} notMerge lazyUpdate opts={{ renderer: 'canvas' }} style={{ width: '100%', height: 330 }} />
        )}
      </Card>

      {/* Grid: Chart 2 (Sources) & Chart 3 (Compliance Mix) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px' }}>
        {/* Chart 2: Emissions by Source */}
        <Card title="Emissions Share by Source" subtitle="Proportion of total emissions generated by fuel and electricity.">
          {loading ? (
            <Skeleton height="220px" />
          ) : (
            <ReactEChartsCore echarts={echarts} option={sourceOption} notMerge lazyUpdate opts={{ renderer: 'canvas' }} style={{ width: '100%', height: 250 }} />
          )}
        </Card>

        {/* Chart 3: Compliance Mix by Sector */}
        <Card title="Compliance Distribution by Sector" subtitle="Click any sector bar to set global sector filter.">
          {loading ? (
            <Skeleton height="220px" />
          ) : (
            <ReactEChartsCore echarts={echarts} option={complianceOption} notMerge lazyUpdate opts={{ renderer: 'canvas' }} onEvents={{ click: (event) => { if (event?.name) setFilter('sector', event.name); } }} style={{ width: '100%', height: 250 }} />
          )}
        </Card>
      </div>

      {/* Chart 4: Top 8 Industries by Average Intensity vs Benchmark */}
      <Card
        title="Top 8 Facilities by Average Carbon Intensity"
        subtitle="Comparing highest emission intensity facilities against their sector benchmark."
      >
        {loading ? (
          <Skeleton height="260px" />
        ) : (
          <ReactEChartsCore echarts={echarts} option={facilityOption} notMerge lazyUpdate opts={{ renderer: 'canvas' }} style={{ width: '100%', height: 300 }} />
        )}
      </Card>

      {/* Table: Latest 8 Flagged Anomalies */}
      <Card
        title="Recent Operational Anomalies"
        subtitle="Latest 8 flagged records identified by IsolationForest with z-score severities."
        action={
          <Link to="/anomalies" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
            View All Anomalies <ArrowRight size={13} />
          </Link>
        }
        padding="0"
      >
        {loading ? (
          <div style={{ padding: '16px' }}><SkeletonTable rows={5} columns={6} /></div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th>Facility</th>
                <th>Sector</th>
                <th>Severity</th>
                <th style={{ textAlign: 'right' }}>z-Score</th>
                <th>Dominant Fuel</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {anomalies.slice(0, 8).map((a, i) => (
                <tr key={i}>
                  <td className="mono" style={{ fontWeight: 600 }}>{a.month}</td>
                  <td>
                    <Link to={`/industries/${a.industry_id}`} style={{ fontWeight: 600, color: 'var(--ink)' }}>
                      {a.industry_name}
                    </Link>
                  </td>
                  <td>{a.sector}</td>
                  <td><SeverityChip severity={a.anomaly?.severity || 'Low'} size="small" /></td>
                  <td className="mono tabular-nums" style={{ textAlign: 'right', fontWeight: 600 }}>
                    {a.anomaly?.z !== undefined ? a.anomaly.z.toFixed(2) : '—'}
                  </td>
                  <td style={{ textTransform: 'capitalize' }}>{a.dominant_source}</td>
                  <td style={{ textAlign: 'right' }}>
                    <Link to={`/industries/${a.industry_id}`} style={{ fontSize: '12px', fontWeight: 600 }}>
                      Inspect →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
