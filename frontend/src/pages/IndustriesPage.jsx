import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Building2, AlertTriangle, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { dataApi } from '../api/data.js';
import { useFilters } from '../context/FilterContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card } from '../components/ui/Card.jsx';
import { StatusChip } from '../components/ui/StatusChip.jsx';
import { SkeletonTable } from '../components/ui/Skeleton.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { formatNumber, formatPercent } from '../utils/formatters.js';

function TinySparkline({ data = [], width = 74, height = 22, color = 'var(--accent)' }) {
  if (!data || data.length < 2) return <span style={{ color: 'var(--ink-muted)' }}>—</span>;
  const values = data.map((d) => (typeof d === 'number' ? d : d.emissions_t || 0));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * (width - 4) + 2;
      const y = height - ((v - min) / range) * (height - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={width} height={height} style={{ overflow: 'visible', display: 'inline-block', verticalAlign: 'middle' }}>
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function IndustriesPage() {
  const navigate = useNavigate();
  const { filters, setFilter, meta } = useFilters();

  const [industries, setIndustries] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [sortKey, setSortKey] = useState('industry_id');
  const [sortDirection, setSortDirection] = useState('asc');

  const fetchIndustries = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await dataApi.getIndustries();
      setIndustries(res?.industries || []);
    } catch (err) {
      console.error('[IndustriesPage] Fetch failed:', err);
      setError(err.message || 'Failed to load industries directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIndustries();
  }, []);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const filteredAndSortedIndustries = useMemo(() => {
    let list = [...industries];

    // Global sector filter
    if (filters.sector) {
      list = list.filter((i) => i.sector === filters.sector);
    }

    // Global state filter
    if (filters.state) {
      list = list.filter((i) => i.state === filters.state);
    }

    // Search query
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter(
        (i) =>
          i.industry_name.toLowerCase().includes(q) ||
          i.industry_id.toLowerCase().includes(q) ||
          i.sector.toLowerCase().includes(q) ||
          i.state.toLowerCase().includes(q)
      );
    }

    // Sort
    list.sort((a, b) => {
      let aVal = a[sortKey];
      let bVal = b[sortKey];

      if (sortKey === 'delta_pct') {
        aVal = a.delta_pct ?? 0;
        bVal = b.delta_pct ?? 0;
      }

      if (aVal === bVal) return 0;
      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;

      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
      }
      return sortDirection === 'asc'
        ? String(aVal).localeCompare(String(bVal))
        : String(bVal).localeCompare(String(aVal));
    });

    return list;
  }, [industries, filters, searchTerm, sortKey, sortDirection]);

  if (error) {
    return <ErrorState message={error} onRetry={fetchIndustries} />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <PageHeader
        title="Industrial Facilities Directory"
        subtitle={`Operational metrics, latest monthly emissions, compliance status, and anomaly flags for ${formatNumber(industries.length)} monitored facilities.`}
      />

      {/* Filter and Search Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '280px', flex: 1 }}>
          <div style={{ position: 'relative', width: '100%', maxWidth: '360px' }}>
            <Search
              size={14}
              style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }}
            />
            <input
              type="text"
              placeholder="Search by facility name, ID, sector..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '100%', paddingLeft: '32px' }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '12px', color: 'var(--ink-muted)' }}>
          <span>Showing <strong>{filteredAndSortedIndustries.length}</strong> of <strong>{industries.length}</strong> facilities</span>
        </div>
      </div>

      {/* Facilities Table */}
      <Card padding="0">
        {loading ? (
          <div style={{ padding: '16px' }}><SkeletonTable rows={10} columns={10} /></div>
        ) : filteredAndSortedIndustries.length === 0 ? (
          <EmptyState
            icon={<Building2 size={32} color="var(--ink-muted)" />}
            title="No matching facilities found"
            description="Try adjusting your search criteria or clearing active sector/state filters."
          />
        ) : (
          <div style={{ width: '100%', overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th onClick={() => handleSort('industry_name')} style={{ cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>Facility</span>
                      {sortKey === 'industry_name' && (sortDirection === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                    </div>
                  </th>
                  <th onClick={() => handleSort('sector')} style={{ cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>Sector</span>
                      {sortKey === 'sector' && (sortDirection === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                    </div>
                  </th>
                  <th onClick={() => handleSort('state')} style={{ cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>State</span>
                      {sortKey === 'state' && (sortDirection === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                    </div>
                  </th>
                  <th onClick={() => handleSort('employees')} style={{ textAlign: 'right', cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px' }}>
                      <span>Employees</span>
                      {sortKey === 'employees' && (sortDirection === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                    </div>
                  </th>
                  <th onClick={() => handleSort('latest_emissions_t')} style={{ textAlign: 'right', cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px' }}>
                      <span>Latest (tCO2e)</span>
                      {sortKey === 'latest_emissions_t' && (sortDirection === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                    </div>
                  </th>
                  <th onClick={() => handleSort('latest_intensity')} style={{ textAlign: 'right', cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px' }}>
                      <span>Intensity</span>
                      {sortKey === 'latest_intensity' && (sortDirection === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                    </div>
                  </th>
                  <th onClick={() => handleSort('delta_pct')} style={{ textAlign: 'right', cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px' }}>
                      <span>vs Benchmark</span>
                      {sortKey === 'delta_pct' && (sortDirection === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                    </div>
                  </th>
                  <th>Status</th>
                  <th onClick={() => handleSort('anomalies_count')} style={{ textAlign: 'center', cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                      <span>Anomalies</span>
                      {sortKey === 'anomalies_count' && (sortDirection === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                    </div>
                  </th>
                  <th style={{ textAlign: 'center' }}>Trajectory (36m)</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSortedIndustries.map((ind) => {
                  const delta = ind.delta_pct !== undefined ? ind.delta_pct * 100 : 0;
                  const deltaColor = delta > 5 ? 'var(--status-positive)' : delta < -5 ? 'var(--status-negative)' : 'var(--status-neutral)';

                  return (
                    <tr
                      key={ind.industry_id}
                      onClick={() => navigate(`/industries/${ind.industry_id}`)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: 600, color: 'var(--ink)' }}>{ind.industry_name}</span>
                          <span className="mono" style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>
                            {ind.industry_id}
                          </span>
                        </div>
                      </td>
                      <td>{ind.sector}</td>
                      <td>{ind.state}</td>
                      <td className="mono tabular-nums" style={{ textAlign: 'right' }}>
                        {formatNumber(ind.employees, 0)}
                      </td>
                      <td className="mono tabular-nums" style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatNumber(ind.latest_emissions_t, 1)}
                      </td>
                      <td className="mono tabular-nums" style={{ textAlign: 'right' }}>
                        {ind.latest_intensity ? ind.latest_intensity.toFixed(2) : '—'}
                      </td>
                      <td className="mono tabular-nums" style={{ textAlign: 'right', fontWeight: 600, color: deltaColor }}>
                        {formatPercent(delta, 1)}
                      </td>
                      <td>
                        <StatusChip status={ind.compliance_status || 'Carbon Neutral'} size="small" />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {ind.anomalies_count > 0 ? (
                          <span
                            className="mono tabular-nums"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              padding: '1px 6px',
                              borderRadius: 'var(--radius-sm)',
                              backgroundColor: 'var(--severity-medium-bg)',
                              color: 'var(--severity-medium)',
                              fontWeight: 600,
                              fontSize: '11px'
                            }}
                          >
                            <AlertTriangle size={10} />
                            {ind.anomalies_count}
                          </span>
                        ) : (
                          <span className="mono" style={{ color: 'var(--ink-muted)', fontSize: '11px' }}>0</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center', padding: '4px 8px' }}>
                        <TinySparkline data={ind.sparkline} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
