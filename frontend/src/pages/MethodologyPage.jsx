import React, { useState, useEffect } from 'react';
import {
  FileText,
  Cpu,
  Layers,
  ArrowRight,
  ShieldAlert,
  Info,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { analysisApi } from '../api/analysis.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card } from '../components/ui/Card.jsx';
import { METHODOLOGY_DISCLOSURE, COMPLIANCE_DISCLOSURE } from '../utils/constants.js';

export function MethodologyPage() {
  const [config, setConfig] = useState(null);

  useEffect(() => {
    analysisApi.getMetrics().then((res) => {
      if (res?.calc_config) {
        setConfig(res.calc_config);
      }
    }).catch(() => {});
  }, []);

  const emissionFactors = [
    { source: 'Electricity', formula: 'kWh × (1 - ren_ratio) × 0.82', factor: '0.82 kg CO2e / kWh', tariff: '₹8.00 / kWh' },
    { source: 'Diesel', formula: 'liters × 2.68', factor: '2.68 kg CO2e / liter', tariff: '₹92.00 / liter' },
    { source: 'Coal', formula: 'tons × 2,420', factor: '2,420.00 kg CO2e / ton', tariff: '₹7.50 / kg (₹7,500 / t)' },
    { source: 'LPG', formula: 'kg × 2.98', factor: '2.98 kg CO2e / kg', tariff: '₹95.00 / kg' }
  ];

  const rulesCatalog = [
    { id: 'ELEC_VFD', title: 'Install variable-frequency drives on motors and compressors', source: 'Electricity', pct: '8%', tariff: '₹8.00/kWh' },
    { id: 'ELEC_COMPRESSOR', title: 'Cut compressor idle time with load/unload control', source: 'Electricity', pct: '5%', tariff: '₹8.00/kWh' },
    { id: 'ELEC_PFC_LED', title: 'Power-factor correction and LED lighting retrofit', source: 'Electricity', pct: '3%', tariff: '₹8.00/kWh' },
    { id: 'DSL_DG', title: 'Optimize DG-set loading and shift peak load to grid', source: 'Diesel', pct: '10%', tariff: '₹92.00/L' },
    { id: 'DSL_FLEET', title: 'Route planning and vehicle idling control for onsite fleet', source: 'Diesel', pct: '6%', tariff: '₹92.00/L' },
    { id: 'COAL_BOILER', title: 'Boiler tune-up and economizer heat recovery installation', source: 'Coal', pct: '7%', tariff: '₹7.50/kg' },
    { id: 'COAL_BIOMASS', title: 'Biomass co-firing (up to 10% thermal substitution)', source: 'Coal', pct: '10%', tariff: '₹7.50/kg' },
    { id: 'LPG_BURNER', title: 'Burner tuning and furnace waste-heat recuperation', source: 'LPG', pct: '6%', tariff: '₹95.00/kg' },
    { id: 'LPG_PNG', title: 'Fuel switch to piped natural gas (PNG)', source: 'LPG', pct: '4%', tariff: '₹95.00/kg' },
    { id: 'REN_MIX', title: 'Raise renewable share to match sector median benchmark', source: 'Renewable', pct: 'Δ to median', tariff: '₹1.00 net/kWh' }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <PageHeader
        title="Analytical Methodology, Constants & Formulation"
        subtitle="Mathematical specifications, emission constants, ML anomaly architecture, and rule engines implemented across CarbonSense."
      />

      {/* Official Disclosure Banner */}
      <div
        style={{
          padding: '14px 16px',
          backgroundColor: 'var(--surface-subtle)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          fontSize: '12px',
          color: 'var(--ink)',
          lineHeight: 1.5
        }}
      >
        <div style={{ fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
          Official Methodology & Compliance Notice:
        </div>
        <div style={{ color: 'var(--ink)' }}>{METHODOLOGY_DISCLOSURE}</div>
        <div style={{ color: 'var(--ink-muted)', marginTop: '4px' }}>{COMPLIANCE_DISCLOSURE}</div>
      </div>

      {/* CSS-Engineered Pipeline Architecture Flow */}
      <Card padding="20px 24px">
        <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
          Architectural Analytics Pipeline
        </div>
        <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginBottom: '16px' }}>
          End-to-end data transformation from raw monthly operational meters to prioritized triage recommendations.
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
            gap: '8px',
            alignItems: 'center'
          }}
        >
          <div style={{ padding: '12px', backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
            <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>Step 1</div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)', marginTop: '2px' }}>Operational Ingestion</div>
            <div className="mono" style={{ fontSize: '10px', color: 'var(--ink-muted)', marginTop: '2px' }}>CSV / Meter Data</div>
          </div>

          <div style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>&rarr;</div>

          <div style={{ padding: '12px', backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
            <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--accent)' }}>Module M1</div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)', marginTop: '2px' }}>Carbon Accounting</div>
            <div className="mono" style={{ fontSize: '10px', color: 'var(--ink-muted)', marginTop: '2px' }}>Eq. 1–3: E_total, I</div>
          </div>

          <div style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>&rarr;</div>

          <div style={{ padding: '12px', backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
            <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--accent)' }}>Module M2</div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)', marginTop: '2px' }}>Benchmarking</div>
            <div className="mono" style={{ fontSize: '10px', color: 'var(--ink-muted)', marginTop: '2px' }}>Eq. 4: ±5% Bounds</div>
          </div>

          <div style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>&rarr;</div>

          <div style={{ padding: '12px', backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
            <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--status-positive)' }}>Module M3</div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)', marginTop: '2px' }}>Anomaly Detection</div>
            <div className="mono" style={{ fontSize: '10px', color: 'var(--ink-muted)', marginTop: '2px' }}>IsoForest & z-score</div>
          </div>

          <div style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>&rarr;</div>

          <div style={{ padding: '12px', backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
            <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--status-negative)' }}>Module M4</div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ink)', marginTop: '2px' }}>Decarbonization</div>
            <div className="mono" style={{ fontSize: '10px', color: 'var(--ink-muted)', marginTop: '2px' }}>Eq. 6: Top 3 Recs</div>
          </div>
        </div>
      </Card>

      {/* Module M1: Emission Calculation Formulation */}
      <Card padding="20px 24px">
        <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
          Module 1: Operational Emission Accounting (Eq. 1–3)
        </div>
        <p style={{ fontSize: '13px', color: 'var(--ink-muted)', marginBottom: '14px' }}>
          Monthly Scope 1 and Scope 2 operational emissions are computed across four distinct fuel vectors:
        </p>

        <div
          className="mono"
          style={{
            padding: '14px 16px',
            backgroundColor: 'var(--surface-subtle)',
            borderRadius: 'var(--radius-sm)',
            fontSize: '12px',
            lineHeight: 1.8,
            color: 'var(--ink)',
            marginBottom: '16px'
          }}
        >
          <div>E_elec = electricity_kwh × (1 - renewable_energy_ratio) × 0.82   [kg CO2e]</div>
          <div>E_diesel = diesel_liters × 2.68                                    [kg CO2e]</div>
          <div>E_coal = coal_tons × 2,420.00                                      [kg CO2e]</div>
          <div>E_lpg = lpg_kg × 2.98                                              [kg CO2e]</div>
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '6px', marginTop: '6px' }}>
            E_total = E_elec + E_diesel + E_coal + E_lpg                           [kg CO2e]
          </div>
          <div>
            Intensity I = E_total / production_volume_units                        [kg CO2e per unit]
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
            <thead>
              <tr style={{ backgroundColor: 'var(--surface-subtle)', borderBottom: '1px solid var(--border)' }}>
                <th style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--ink-muted)' }}>Source</th>
                <th style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--ink-muted)' }}>Accounting Formula</th>
                <th style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--ink-muted)' }}>Emission Factor</th>
                <th style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--ink-muted)' }}>Assumed Tariff (INR)</th>
              </tr>
            </thead>
            <tbody>
              {emissionFactors.map((f) => (
                <tr key={f.source} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--ink)' }}>{f.source}</td>
                  <td className="mono" style={{ padding: '8px 12px' }}>{f.formula}</td>
                  <td className="mono" style={{ padding: '8px 12px', color: 'var(--accent)', fontWeight: 600 }}>{f.factor}</td>
                  <td className="mono" style={{ padding: '8px 12px' }}>{f.tariff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Module M2: Compliance Classification Formulation */}
      <Card padding="20px 24px">
        <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
          Module 2: Compliance Classification Logic (Eq. 4)
        </div>
        <p style={{ fontSize: '13px', color: 'var(--ink-muted)', marginBottom: '14px' }}>
          Sector benchmark <code className="mono">B</code> represents the median intensity of all historical records belonging to that sector. Relative percentage deviation <code className="mono">&Delta;%</code>:
        </p>

        <div
          className="mono"
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--surface-subtle)',
            borderRadius: 'var(--radius-sm)',
            fontSize: '12px',
            color: 'var(--ink)',
            marginBottom: '16px'
          }}
        >
          delta_pct = (I - B) / B
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          <div style={{ padding: '12px 14px', backgroundColor: 'var(--status-positive-bg)', border: '1px solid var(--status-positive-border)', borderRadius: 'var(--radius-sm)' }}>
            <div style={{ fontWeight: 600, color: 'var(--status-positive)', fontSize: '13px' }}>Carbon Positive</div>
            <div style={{ fontSize: '12px', color: 'var(--ink)', marginTop: '4px' }}>
              <code className="mono">&Delta;% &gt; +5.0%</code> above sector median (elevated emissions intensity). Triggers decarbonization rules.
            </div>
          </div>

          <div style={{ padding: '12px 14px', backgroundColor: 'var(--status-neutral-bg)', border: '1px solid var(--status-neutral-border)', borderRadius: 'var(--radius-sm)' }}>
            <div style={{ fontWeight: 600, color: 'var(--status-neutral)', fontSize: '13px' }}>Carbon Neutral</div>
            <div style={{ fontSize: '12px', color: 'var(--ink)', marginTop: '4px' }}>
              Within <code className="mono">&plusmn;5.0%</code> of sector median intensity. Normal operating boundaries.
            </div>
          </div>

          <div style={{ padding: '12px 14px', backgroundColor: 'var(--status-negative-bg)', border: '1px solid var(--status-negative-border)', borderRadius: 'var(--radius-sm)' }}>
            <div style={{ fontWeight: 600, color: 'var(--status-negative)', fontSize: '13px' }}>Carbon Negative</div>
            <div style={{ fontSize: '12px', color: 'var(--ink)', marginTop: '4px' }}>
              <code className="mono">&Delta;% &lt; -5.0%</code> below sector median (superior efficiency). Outperforming peer median.
            </div>
          </div>
        </div>
      </Card>

      {/* Module M3: Anomaly Detection Formulation */}
      <Card padding="20px 24px">
        <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
          Module 3: Isolation Forest & Severity Scoring (Eq. 5)
        </div>
        <p style={{ fontSize: '13px', color: 'var(--ink-muted)', marginBottom: '14px' }}>
          Trained on standardized features <code className="mono">[E_total, intensity]</code> per facility. Severity uses longitudinal historical mean <code className="mono">&mu;</code> and standard deviation <code className="mono">&sigma;</code>:
        </p>

        <div
          className="mono"
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--surface-subtle)',
            borderRadius: 'var(--radius-sm)',
            fontSize: '12px',
            color: 'var(--ink)',
            marginBottom: '16px'
          }}
        >
          z = (E_total - mu_industry) / sigma_industry
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', fontSize: '12px' }}>
          <div style={{ padding: '10px 12px', backgroundColor: 'var(--severity-high-bg)', border: '1px solid var(--severity-high-border)', borderRadius: 'var(--radius-sm)' }}>
            <span style={{ fontWeight: 600, color: 'var(--severity-high)' }}>High Severity:</span> |z| &ge; 2.5
          </div>
          <div style={{ padding: '10px 12px', backgroundColor: 'var(--severity-medium-bg)', border: '1px solid var(--severity-medium-border)', borderRadius: 'var(--radius-sm)' }}>
            <span style={{ fontWeight: 600, color: 'var(--severity-medium)' }}>Medium Severity:</span> 1.5 &le; |z| &lt; 2.5
          </div>
          <div style={{ padding: '10px 12px', backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}>
            <span style={{ fontWeight: 600, color: 'var(--severity-low)' }}>Low Severity:</span> |z| &lt; 1.5
          </div>
        </div>
      </Card>

      {/* Module M4: Decarbonization Rules Catalog */}
      <Card padding="20px 24px">
        <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
          Module 4: Decarbonization Rules & Priority Optimization (Eq. 6)
        </div>
        <p style={{ fontSize: '13px', color: 'var(--ink-muted)', marginBottom: '14px' }}>
          Triggered when a record is flagged as an anomaly or classified as Carbon Positive. Priority is a weighted composite of normalized carbon abatement and economic savings:
        </p>

        <div
          className="mono"
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--surface-subtle)',
            borderRadius: 'var(--radius-sm)',
            fontSize: '12px',
            color: 'var(--ink)',
            marginBottom: '16px'
          }}
        >
          priority = 0.60 × norm(co2_kg_saved) + 0.40 × norm(cost_inr_saved)
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
            <thead>
              <tr style={{ backgroundColor: 'var(--surface-subtle)', borderBottom: '1px solid var(--border)' }}>
                <th style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--ink-muted)' }}>Rule ID</th>
                <th style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--ink-muted)' }}>Intervention Measure</th>
                <th style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--ink-muted)' }}>Target Source</th>
                <th style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--ink-muted)' }}>Reduction Pct</th>
                <th style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--ink-muted)' }}>Assumed Tariff</th>
              </tr>
            </thead>
            <tbody>
              {rulesCatalog.map((r) => (
                <tr key={r.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td className="mono" style={{ padding: '8px 12px', fontWeight: 600 }}>{r.id}</td>
                  <td style={{ padding: '8px 12px' }}>{r.title}</td>
                  <td style={{ padding: '8px 12px', textTransform: 'capitalize' }}>{r.source}</td>
                  <td className="mono" style={{ padding: '8px 12px', color: 'var(--accent)', fontWeight: 600 }}>{r.pct}</td>
                  <td className="mono" style={{ padding: '8px 12px' }}>{r.tariff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Limitations Block */}
      <Card padding="20px 24px">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <ShieldAlert size={18} color="var(--severity-high)" />
          <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--ink)' }}>
            System Constraints & Analytical Limitations
          </div>
        </div>

        <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', color: 'var(--ink)', lineHeight: 1.7 }}>
          <li>
            <strong>Project-Defined Implementation Factors:</strong> Emission multipliers (e.g. 0.82 kg CO2e/kWh, 2.68 kg/L diesel, 2,420 kg/ton coal) and tariffs are project-defined implementation parameters rather than audited statutory emissions factors.
          </li>
          <li>
            <strong>Analytical Proxy vs Legal Decision:</strong> The ±5% compliance classification provides an operational benchmarking proxy and does not constitute a legal or regulatory determination of compliance under the Bureau of Energy Efficiency (BEE) or Central Pollution Control Board (CPCB) statutes.
          </li>
          <li>
            <strong>Modeled Estimates for Recommendations:</strong> Carbon and monetary savings are heuristic estimates derived from static percentage reductions and assumed linear unit tariffs. Real-world capital expenditure (CAPEX) and implementation lead times require detailed plant engineering audits.
          </li>
          <li>
            <strong>Evaluation Ground-Truth Separation:</strong> The ground-truth <code className="mono">anomaly_flag</code> column in the dataset is utilized strictly for post-hoc empirical validation (precision, recall, ROC-AUC) and is strictly withheld from model training.
          </li>
        </ul>
      </Card>
    </div>
  );
}