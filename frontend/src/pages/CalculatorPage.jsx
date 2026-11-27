import React, { useState } from 'react';
import {
  Calculator,
  ArrowRight,
  Sparkles,
  Zap,
  Flame,
  CheckCircle2,
  Info,
  RotateCcw
} from 'lucide-react';
import { analysisApi } from '../api/analysis.js';
import { useFilters } from '../context/FilterContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Button } from '../components/ui/Button.jsx';
import { StatusChip } from '../components/ui/StatusChip.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { formatNumber, formatCurrency, formatPercent } from '../utils/formatters.js';

const SOURCE_COLORS = {
  electricity: '#1F6F4A',
  diesel: '#6B7280',
  coal: '#1F2937',
  lpg: '#C08A1E'
};

const DEFAULT_SECTOR = 'Cement';

// Sample operational presets
const PRESETS = {
  cement: {
    sector: 'Cement',
    electricity_kwh: '450000',
    diesel_liters: '35000',
    coal_tons: '1200',
    lpg_kg: '2500',
    production_volume_units: '35000',
    renewable_energy_ratio: '0.08'
  },
  textile: {
    sector: 'Textile',
    electricity_kwh: '180000',
    diesel_liters: '12000',
    coal_tons: '80',
    lpg_kg: '1500',
    production_volume_units: '85000',
    renewable_energy_ratio: '0.12'
  },
  steel: {
    sector: 'Steel / Iron',
    electricity_kwh: '850000',
    diesel_liters: '65000',
    coal_tons: '3500',
    lpg_kg: '4000',
    production_volume_units: '9500',
    renewable_energy_ratio: '0.05'
  }
};

export function CalculatorPage() {
  const { meta } = useFilters();

  const [form, setForm] = useState(PRESETS.cement);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const sectors = meta?.sectors || [
    'Cement',
    'Chemical / Pharma',
    'Food Processing',
    'Paper & Pulp',
    'Steel / Iron',
    'Textile'
  ];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handlePreset = (presetKey) => {
    if (PRESETS[presetKey]) {
      setForm(PRESETS[presetKey]);
      setResult(null);
      setError(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericFields = [
      'electricity_kwh', 'diesel_liters', 'coal_tons', 'lpg_kg',
      'production_volume_units', 'renewable_energy_ratio'
    ];
    const parsed = {};
    for (const field of numericFields) {
      const raw = form[field];
      const value = Number(raw);
      if (String(raw).trim() === '' || !Number.isFinite(value)) {
        setError(`${field.replaceAll('_', ' ')} must be a finite number.`);
        setResult(null);
        return;
      }
      parsed[field] = value;
    }
    if (numericFields.slice(0, 4).some((field) => parsed[field] < 0)) {
      setError('Energy and fuel quantities must be zero or greater.');
      setResult(null);
      return;
    }
    if (parsed.production_volume_units <= 0) {
      setError('Production volume must be greater than zero.');
      setResult(null);
      return;
    }
    if (parsed.renewable_energy_ratio < 0 || parsed.renewable_energy_ratio > 1) {
      setError('Renewable share must be between 0 and 1.');
      setResult(null);
      return;
    }
    try {
      setLoading(true);
      setError(null);

      const payload = {
        record: {
          sector: form.sector,
          electricity_kwh: parsed.electricity_kwh,
          diesel_liters: parsed.diesel_liters,
          coal_tons: parsed.coal_tons,
          lpg_kg: parsed.lpg_kg,
          production_volume_units: parsed.production_volume_units,
          renewable_energy_ratio: parsed.renewable_energy_ratio
        }
      };

      const res = await analysisApi.quickCalculate(payload);
      setResult(res);
    } catch (err) {
      console.error('[CalculatorPage] Quick calculate failed:', err);
      setError(err.message || 'Failed to compute quick emissions analysis.');
    } finally {
      setLoading(false);
    }
  };

  const totalEmissionsT = result?.emissions_kg?.total
    ? result.emissions_kg.total / 1000
    : 0;

  // Breakdown shares
  const elecShare = result?.emissions_kg?.total
    ? ((result.emissions_kg.electricity / result.emissions_kg.total) * 100).toFixed(1)
    : '0';
  const dieselShare = result?.emissions_kg?.total
    ? ((result.emissions_kg.diesel / result.emissions_kg.total) * 100).toFixed(1)
    : '0';
  const coalShare = result?.emissions_kg?.total
    ? ((result.emissions_kg.coal / result.emissions_kg.total) * 100).toFixed(1)
    : '0';
  const lpgShare = result?.emissions_kg?.total
    ? ((result.emissions_kg.lpg / result.emissions_kg.total) * 100).toFixed(1)
    : '0';

  return (
    <div>
      <PageHeader
        title="Interactive Quick Analysis Calculator"
        subtitle="Simulate monthly facility operations. All calculations and recommendation rankings originate strictly from backend calc-service."
      />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))',
          gap: '24px',
          alignItems: 'start'
        }}
      >
        {/* Left Column: Form */}
        <div>
          <Card padding="20px 24px">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>
                Operational Inputs
              </div>

              {/* Presets */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>Load preset:</span>
                <button
                  type="button"
                  onClick={() => handlePreset('cement')}
                  style={{
                    padding: '2px 8px',
                    fontSize: '11px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--surface-subtle)',
                    cursor: 'pointer'
                  }}
                >
                  Cement
                </button>
                <button
                  type="button"
                  onClick={() => handlePreset('textile')}
                  style={{
                    padding: '2px 8px',
                    fontSize: '11px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--surface-subtle)',
                    cursor: 'pointer'
                  }}
                >
                  Textile
                </button>
                <button
                  type="button"
                  onClick={() => handlePreset('steel')}
                  style={{
                    padding: '2px 8px',
                    fontSize: '11px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--surface-subtle)',
                    cursor: 'pointer'
                  }}
                >
                  Steel
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Sector */}
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                  Industrial Sector
                </label>
                <select
                  name="sector"
                  value={form.sector}
                  onChange={handleChange}
                  style={{
                    width: '100%',
                    height: '34px',
                    padding: '0 10px',
                    fontSize: '13px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--ink)'
                  }}
                >
                  {sectors.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              {/* Grid 2-cols: Electricity & Renewable Ratio */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                    Electricity (kWh)
                  </label>
                  <input
                    type="number"
                    name="electricity_kwh"
                    value={form.electricity_kwh}
                    onChange={handleChange}
                    className="mono"
                    required
                    style={{
                      width: '100%',
                      height: '34px',
                      padding: '0 10px',
                      fontSize: '13px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--ink)'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                    Renewable Share (0.0–1.0)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    name="renewable_energy_ratio"
                    value={form.renewable_energy_ratio}
                    onChange={handleChange}
                    className="mono"
                    required
                    style={{
                      width: '100%',
                      height: '34px',
                      padding: '0 10px',
                      fontSize: '13px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--ink)'
                    }}
                  />
                </div>
              </div>

              {/* Grid 3-cols: Diesel, Coal, LPG */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                    Diesel (Liters)
                  </label>
                  <input
                    type="number"
                    name="diesel_liters"
                    value={form.diesel_liters}
                    onChange={handleChange}
                    className="mono"
                    required
                    style={{
                      width: '100%',
                      height: '34px',
                      padding: '0 10px',
                      fontSize: '13px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--ink)'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                    Coal (Tonnes)
                  </label>
                  <input
                    type="number"
                    name="coal_tons"
                    value={form.coal_tons}
                    onChange={handleChange}
                    className="mono"
                    required
                    style={{
                      width: '100%',
                      height: '34px',
                      padding: '0 10px',
                      fontSize: '13px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--ink)'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                    LPG (kg)
                  </label>
                  <input
                    type="number"
                    name="lpg_kg"
                    value={form.lpg_kg}
                    onChange={handleChange}
                    className="mono"
                    required
                    style={{
                      width: '100%',
                      height: '34px',
                      padding: '0 10px',
                      fontSize: '13px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--ink)'
                    }}
                  />
                </div>
              </div>

              {/* Production Volume */}
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                  Production Output (Finished Units)
                </label>
                <input
                  type="number"
                  name="production_volume_units"
                  value={form.production_volume_units}
                  onChange={handleChange}
                  className="mono"
                  required
                  min="1"
                  style={{
                    width: '100%',
                    height: '34px',
                    padding: '0 10px',
                    fontSize: '13px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--ink)'
                  }}
                />
              </div>

              <div style={{ marginTop: '8px' }}>
                <Button type="submit" disabled={loading} style={{ width: '100%' }}>
                  {loading ? 'Evaluating via calc-service...' : 'Evaluate Operational Emissions'}
                </Button>
              </div>
            </form>
          </Card>
        </div>

        {/* Right Column: Results Panel */}
        <div>
          {loading ? (
            <Card padding="20px">
              <Skeleton height={30} style={{ marginBottom: '14px' }} />
              <Skeleton height={80} style={{ marginBottom: '14px' }} />
              <Skeleton height={120} style={{ marginBottom: '14px' }} />
              <Skeleton height={140} />
            </Card>
          ) : error ? (
            <ErrorState title="Calculation Failed" message={error} onRetry={handleSubmit} />
          ) : !result ? (
            <Card padding="32px 24px" style={{ textAlign: 'center' }}>
              <div style={{ display: 'inline-flex', padding: '12px', borderRadius: '50%', backgroundColor: 'var(--surface-subtle)', marginBottom: '12px' }}>
                <Calculator size={32} color="var(--accent)" />
              </div>
              <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
                Awaiting Operational Parameters
              </div>
              <div style={{ fontSize: '12px', color: 'var(--ink-muted)', maxWidth: '340px', margin: '0 auto' }}>
                Input monthly energy consumption quantities on the left to trigger the M1 emission accounting and M2 compliance classification pipeline.
              </div>
            </Card>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Primary Results Card */}
              <Card padding="20px">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
                      Total Simulated Footprint
                    </div>
                    <div className="mono" style={{ fontSize: '26px', fontWeight: 600, color: 'var(--ink)' }}>
                      {formatNumber(totalEmissionsT, 2)} <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--ink-muted)' }}>tCO2e</span>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '4px' }}>
                      Status
                    </div>
                    <StatusChip status={result.compliance_status} showThreshold={true} />
                  </div>
                </div>

                {/* Intensity vs Sector Benchmark */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                    padding: '12px',
                    backgroundColor: 'var(--surface-subtle)',
                    borderRadius: 'var(--radius-sm)',
                    marginBottom: '16px'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
                      Operational Intensity
                    </div>
                    <div className="mono" style={{ fontSize: '16px', fontWeight: 600, color: 'var(--ink)' }}>
                      {formatNumber(result.intensity, 2)} <span style={{ fontSize: '10px', color: 'var(--ink-muted)' }}>kg/u</span>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
                      Benchmark ({form.sector})
                    </div>
                    <div className="mono" style={{ fontSize: '16px', fontWeight: 600, color: 'var(--ink)' }}>
                      {formatNumber(result.benchmark_intensity, 2)} <span style={{ fontSize: '10px', color: 'var(--ink-muted)' }}>kg/u</span>
                    </div>
                    <div
                      className="mono"
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        color: result.delta_pct > 0.05 ? 'var(--status-positive)' : result.delta_pct < -0.05 ? 'var(--status-negative)' : 'var(--status-neutral)'
                      }}
                    >
                      {formatPercent(result.delta_pct * 100, 1)} vs median
                    </div>
                  </div>
                </div>

                {/* Emissions by Source Stack Bar */}
                <div style={{ marginBottom: '12px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: '6px' }}>
                    Source Emissions Share (%)
                  </div>
                  <div style={{ width: '100%', height: '14px', borderRadius: '4px', overflow: 'hidden', display: 'flex' }}>
                    <div style={{ width: `${coalShare}%`, backgroundColor: SOURCE_COLORS.coal }} title={`Coal: ${coalShare}%`} />
                    <div style={{ width: `${elecShare}%`, backgroundColor: SOURCE_COLORS.electricity }} title={`Electricity: ${elecShare}%`} />
                    <div style={{ width: `${dieselShare}%`, backgroundColor: SOURCE_COLORS.diesel }} title={`Diesel: ${dieselShare}%`} />
                    <div style={{ width: `${lpgShare}%`, backgroundColor: SOURCE_COLORS.lpg }} title={`LPG: ${lpgShare}%`} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--ink-muted)', marginTop: '4px' }}>
                    <span>Coal {coalShare}%</span>
                    <span>Elec {elecShare}%</span>
                    <span>Diesel {dieselShare}%</span>
                    <span>LPG {lpgShare}%</span>
                  </div>
                </div>
              </Card>

              {/* Substituted M1 Formula Walkthrough */}
              <Card padding="16px 18px">
                <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)', marginBottom: '8px' }}>
                  Mathematical Substitution (M1 Emission Formulation)
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: '11px',
                    padding: '10px 12px',
                    backgroundColor: 'var(--surface-subtle)',
                    borderRadius: 'var(--radius-sm)',
                    lineHeight: 1.6,
                    color: 'var(--ink)'
                  }}
                >
                  <div>E_elec = {form.electricity_kwh} × (1 - {form.renewable_energy_ratio}) × 0.82 = <strong>{formatNumber(result.emissions_kg?.electricity, 1)} kg</strong></div>
                  <div>E_diesel = {form.diesel_liters} × 2.68 = <strong>{formatNumber(result.emissions_kg?.diesel, 1)} kg</strong></div>
                  <div>E_coal = {form.coal_tons} × 2,420 = <strong>{formatNumber(result.emissions_kg?.coal, 1)} kg</strong></div>
                  <div>E_lpg = {form.lpg_kg} × 2.98 = <strong>{formatNumber(result.emissions_kg?.lpg, 1)} kg</strong></div>
                  <div style={{ borderTop: '1px solid var(--border)', marginTop: '6px', paddingTop: '6px' }}>
                    E_total = {formatNumber(result.emissions_kg?.total, 1)} kg CO2e = <strong>{formatNumber(totalEmissionsT, 2)} tCO2e</strong>
                  </div>
                  <div>
                    Intensity I = {formatNumber(result.emissions_kg?.total, 1)} / {form.production_volume_units} = <strong>{formatNumber(result.intensity, 2)} kg CO2e/unit</strong>
                  </div>
                </div>
              </Card>

              {/* Top 3 Recommendations */}
              {result.recommendations && result.recommendations.length > 0 && (
                <Card padding="16px 18px">
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
                    Top Prioritized Decarbonization Interventions
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--ink-muted)', marginBottom: '12px' }}>
                    Rule candidates ranked by composite abatement potential and financial return.
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {result.recommendations.slice(0, 3).map((rec, i) => (
                      <div
                        key={i}
                        style={{
                          padding: '10px 12px',
                          backgroundColor: 'var(--surface-subtle)',
                          border: '1px solid var(--border)',
                          borderRadius: 'var(--radius-sm)'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)' }}>
                            {rec.title}
                          </span>
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 600,
                              textTransform: 'uppercase',
                              padding: '1px 6px',
                              borderRadius: 'var(--radius-sm)',
                              backgroundColor: 'var(--surface)',
                              border: '1px solid var(--border)',
                              color: SOURCE_COLORS[rec.source] || 'var(--ink)'
                            }}
                          >
                            {rec.source}
                          </span>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                          <span className="mono" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                            {formatNumber(rec.co2_kg_saved, 0)} kg CO2e/mo
                          </span>
                          <span className="mono" style={{ color: 'var(--ink)', fontWeight: 600 }}>
                            {formatCurrency(rec.cost_inr_saved, 0)}/mo
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
