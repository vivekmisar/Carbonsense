import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  CheckCircle2,
  Clock,
  ExternalLink,
  Tag,
  Check,
  Building2,
  ChevronDown
} from 'lucide-react';
import { recommendationsApi } from '../api/recommendations.js';
import { useFilters } from '../context/FilterContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { formatNumber, formatCurrency, formatMonth } from '../utils/formatters.js';

const SOURCE_COLORS = {
  electricity: '#1F6F4A',
  diesel: '#6B7280',
  coal: '#1F2937',
  lpg: '#C08A1E'
};

const STATUS_CONFIG = {
  open: { label: 'Open', color: 'var(--severity-medium)', bg: 'var(--surface-subtle)' },
  accepted: { label: 'Accepted', color: 'var(--accent)', bg: 'var(--accent-subtle)' },
  done: { label: 'Done', color: 'var(--status-negative)', bg: 'var(--status-negative-bg)' },
  dismissed: { label: 'Dismissed', color: 'var(--ink-muted)', bg: 'var(--surface-subtle)' }
};

export function RecommendationsPage() {
  const { meta, filters: globalFilters } = useFilters();

  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [sectorFilter, setSectorFilter] = useState(globalFilters.sector || 'all');
  const [industryFilter, setIndustryFilter] = useState('all');

  // Updating tracker
  const [updatingRecId, setUpdatingRecId] = useState(null);

  const fetchRecommendations = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = { limit: 300 };
      if (statusFilter !== 'all') params.status = statusFilter;
      if (sectorFilter !== 'all') params.sector = sectorFilter;
      if (industryFilter !== 'all') params.industry_id = industryFilter;

      const res = await recommendationsApi.getRecommendations(params);
      setRecommendations(res?.data || []);
    } catch (err) {
      console.error('[RecommendationsPage] Fetch failed:', err);
      setError(err.message || 'Failed to load recommendations.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, sectorFilter, industryFilter]);

  useEffect(() => {
    fetchRecommendations();
  }, [fetchRecommendations]);

  // Compute top strip totals for Accepted and Done
  const totals = useMemo(() => {
    let acceptedCo2 = 0;
    let acceptedInr = 0;
    let doneCo2 = 0;
    let doneInr = 0;

    recommendations.forEach((r) => {
      if (r.status === 'accepted') {
        acceptedCo2 += r.co2_kg_saved || 0;
        acceptedInr += r.cost_inr_saved || 0;
      } else if (r.status === 'done') {
        doneCo2 += r.co2_kg_saved || 0;
        doneInr += r.cost_inr_saved || 0;
      }
    });

    return {
      acceptedCo2,
      acceptedInr,
      doneCo2,
      doneInr
    };
  }, [recommendations]);

  // Optimistic update of status
  const handleStatusChange = async (recId, newStatus) => {
    const prevList = [...recommendations];
    // Optimistically update
    setRecommendations((prev) =>
      prev.map((r) => (r.rec_id === recId ? { ...r, status: newStatus } : r))
    );
    try {
      setUpdatingRecId(recId);
      await recommendationsApi.patchStatus(recId, newStatus);
    } catch (err) {
      console.error('[RecommendationsPage] Update failed:', err);
      // Revert on failure
      setRecommendations(prevList);
      alert(`Failed to save status: ${err.message}`);
    } finally {
      setUpdatingRecId(null);
    }
  };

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
        title="Decarbonization Action Board"
        subtitle="Ranked energy efficiency, fuel switching, and mitigation measures triggered by operational anomalies and Carbon Positive periods."
      />

      {/* Top Strip: Totals for Accepted and Done */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '12px',
          marginBottom: '20px'
        }}
      >
        <Card padding="12px 16px">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--accent)', marginBottom: '4px' }}>
            <CheckCircle2 size={13} /> Accepted Mitigation (Active Plan)
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '10px' }}>
            <div>
              <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--ink)' }}>
                {formatNumber(totals.acceptedCo2 / 1000, 1)} <span style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>tCO2e/mo</span>
              </div>
              <div style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>
                {formatNumber(totals.acceptedCo2)} kg CO2e
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="mono" style={{ fontSize: '16px', fontWeight: 600, color: 'var(--accent)' }}>
                {formatCurrency(totals.acceptedInr, 0)}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>
                per month
              </div>
            </div>
          </div>
        </Card>

        <Card padding="12px 16px">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--status-negative)', marginBottom: '4px' }}>
            <Check size={13} /> Completed Interventions (Done)
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '10px' }}>
            <div>
              <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--ink)' }}>
                {formatNumber(totals.doneCo2 / 1000, 1)} <span style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>tCO2e/mo</span>
              </div>
              <div style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>
                {formatNumber(totals.doneCo2)} kg CO2e
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="mono" style={{ fontSize: '16px', fontWeight: 600, color: 'var(--status-negative)' }}>
                {formatCurrency(totals.doneInr, 0)}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>
                per month
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card padding="12px 16px" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', letterSpacing: '0.04em' }}>
              Triage Filters:
            </span>

            {/* Status Select */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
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
              <option value="all">All Statuses</option>
              <option value="open">Open (Unreviewed)</option>
              <option value="accepted">Accepted (Committed)</option>
              <option value="done">Done (Implemented)</option>
              <option value="dismissed">Dismissed</option>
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

            {/* Industry Select */}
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

          <div style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
            Showing <strong>{recommendations.length}</strong> ranked candidates
          </div>
        </div>
      </Card>

      {/* Recommendations Board */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' }}>
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} height={210} />
          ))}
        </div>
      ) : error ? (
        <ErrorState title="Failed to load recommendations" message={error} onRetry={fetchRecommendations} />
      ) : recommendations.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={32} color="var(--accent)" />}
          title="No Recommendations Found"
          description="No mitigation opportunities match the current filter selection."
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' }}>
          {recommendations.map((rec) => {
            const currentStatus = rec.status || 'open';
            const isUpdating = updatingRecId === rec.rec_id;
            const statusStyle = STATUS_CONFIG[currentStatus] || STATUS_CONFIG.open;

            return (
              <Card
                key={rec.rec_id}
                padding="16px 18px"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  borderLeft: currentStatus === 'accepted' ? '3px solid var(--accent)' : currentStatus === 'done' ? '3px solid var(--status-negative)' : '1px solid var(--border)'
                }}
              >
                <div>
                  {/* Top Bar: Fuel Tag & Confidence Tag */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '2px 8px',
                        fontSize: '10px',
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

                  {/* Facility Name & Month */}
                  <div style={{ fontSize: '11px', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                    <Link
                      to={`/industries/${rec.industry_id}`}
                      style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}
                    >
                      {rec.industry_name} ({rec.industry_id})
                    </Link>{' '}
                    · {formatMonth(rec.month)}
                  </div>

                  {/* Title */}
                  <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)', marginBottom: '14px', lineHeight: 1.4 }}>
                    {rec.title}
                  </div>

                  {/* Metrics Box */}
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
                        CO2e Abatement
                      </div>
                      <div className="mono" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--accent)' }}>
                        {formatNumber(rec.co2_kg_saved, 0)} <span style={{ fontSize: '10px', fontWeight: 500, color: 'var(--ink-muted)' }}>kg/mo</span>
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

                  {/* Priority Bar with Tooltip Information */}
                  <div
                    style={{ marginBottom: '16px' }}
                    title={`Composite Priority: ${rec.priority?.toFixed(3)} | Norm CO2: ${rec.co2_norm?.toFixed(3) || '—'} | Norm Cost: ${rec.cost_norm?.toFixed(3) || '—'}`}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
                      <span style={{ color: 'var(--ink-muted)' }}>Composite Priority:</span>
                      <span className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>
                        {rec.priority?.toFixed(2)}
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

                {/* Status Triage Controls */}
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>Workflow State:</span>
                    <span
                      className="mono"
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        color: statusStyle.color
                      }}
                    >
                      {statusStyle.label}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
                    {['open', 'accepted', 'done', 'dismissed'].map((st) => (
                      <button
                        key={st}
                        disabled={isUpdating}
                        onClick={() => handleStatusChange(rec.rec_id, st)}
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
  );
}