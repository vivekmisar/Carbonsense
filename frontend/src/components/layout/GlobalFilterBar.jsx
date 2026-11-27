import React from 'react';
import { RotateCcw, Filter } from 'lucide-react';
import { useFilters } from '../../context/FilterContext.jsx';
import { Select } from '../ui/Select.jsx';
import { DateRangeFilter } from '../ui/DateRangeFilter.jsx';
import { Button } from '../ui/Button.jsx';

export function GlobalFilterBar({ showFilters = true }) {
  const { filters, setFilter, setFilters, resetFilters, meta } = useFilters();

  if (!showFilters) return null;

  const hasActiveFilters = Boolean(
    filters.sector || filters.state || filters.from || filters.to
  );

  return (
    <div className="app-filterbar"
      style={{
        padding: '12px 28px',
        backgroundColor: 'var(--surface)',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        flexWrap: 'wrap'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--ink-muted)', fontSize: '12px', fontWeight: 600 }}>
          <Filter size={13} />
          <span>Filters:</span>
        </div>

        {/* Sector select */}
        <Select
          value={filters.sector}
          onChange={(e) => setFilter('sector', e.target.value)}
          options={meta.sectors || []}
          placeholder="All Sectors"
          style={{ minWidth: '150px' }}
        />

        {/* State select */}
        <Select
          value={filters.state}
          onChange={(e) => setFilter('state', e.target.value)}
          options={meta.states || []}
          placeholder="All States"
          style={{ minWidth: '140px' }}
        />

        {/* Date range filter */}
        <DateRangeFilter
          from={filters.from}
          to={filters.to}
          onChange={({ from, to }) => setFilters({ from, to })}
          min={meta.date_range?.from || '2021-01'}
          max={meta.date_range?.to || '2023-12'}
        />
      </div>

      {hasActiveFilters && (
        <Button
          size="sm"
          variant="outline"
          onClick={resetFilters}
          icon={<RotateCcw size={12} />}
        >
          Reset
        </Button>
      )}
    </div>
  );
}
