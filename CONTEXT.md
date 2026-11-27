# CarbonSense: shared context (read fully before any work)
Purpose: carbon accounting + compliance classification + anomaly detection + ranked recommendations for industrial facilities, from monthly operational data. Demo for a panel; must run perfectly on localhost. Based on our research paper and implementation paper.

## Architecture (microservices, all local, no Docker)
frontend (Vite React JS, :5173) -> gateway (Express :5000) -> auth-service (Express :5001, MongoDB db carbonsense_auth) and data-service (Express :5002, MongoDB db carbonsense_data) -> calc-service (Django+DRF :8001, stateless, NO database models).
- ALL calculation and ML happens ONLY in calc-service (Python: pandas, numpy, scikit-learn). It returns JSON only. No Django templates, no matplotlib/plotly or any Python visualization.
- ALL visualization happens ONLY in the React frontend (Recharts).
- Frontend talks ONLY to gateway. Gateway forwards /api/x -> service /x. calc-service is internal: only data-service calls it.
- Headers: gateway verifies JWT, then forwards x-user-id, x-user-role, x-internal-key. data-service and calc-service reject requests lacking the correct x-internal-key.
- Env vars: gateway {PORT=5000, JWT_SECRET, INTERNAL_API_KEY, AUTH_URL=http://localhost:5001, DATA_URL=http://localhost:5002, CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173}; auth {PORT=5001, MONGO_URI=mongodb://127.0.0.1:27017/carbonsense_auth, JWT_SECRET, JWT_EXPIRES=2h}; data {PORT=5002, MONGO_URI=mongodb://127.0.0.1:27017/carbonsense_data, CALC_URL=http://localhost:8001, INTERNAL_API_KEY, CSV_PATH=../../data/carbon_compliance_india_full.csv}; calc {INTERNAL_API_KEY, DJANGO_SECRET_KEY}; frontend {VITE_API_URL=http://localhost:5000/api}. Each service has .env.example and a created .env with dev values.
- Conventions: JSON fields snake_case; errors {"error":{"code":"...","message":"..."}}; internal emissions unit = kg CO2e; dashboard shows tCO2e = kg/1000; months as "YYYY-MM"; money in INR shown with en-IN formatting.

## Dataset (use STRICTLY; never invent or alter data)
File data/carbon_compliance_india_full.csv: 1,080 rows = 30 industries x 36 months (2021-01..2023-12), 6 sectors, 14 states. Columns: industry_id, industry_name, sector, state, month, electricity_kwh, diesel_liters, coal_tons, lpg_kg, production_volume_units, transport_distance_km, renewable_energy_ratio, num_employees, anomaly_flag (0/1, ~21.9% are 1; used ONLY for evaluation, never as a model feature). Inspect the real file first and parse "month" robustly. The user will later append more rows with the same columns, so nothing may be hard-coded to 30 industries or 36 months.

## M1 Emission calculation (paper Eq.1-3, LPG unit fixed)
E_elec = electricity_kwh * (1 - renewable_energy_ratio) * 0.82
E_diesel = diesel_liters * 2.68 ; E_coal = coal_tons * 2420 ; E_lpg = lpg_kg * 2.98     (all kg CO2e)
E_total = sum of the four. Intensity I = E_total / production_volume_units (kg CO2e per unit).
These factors are project-defined implementation values, not audited regulatory factors; the UI must say so. Keep them in one config module with a comment.

## M2 Compliance (paper Eq.4)
Benchmark B = median intensity of the record's SECTOR over the whole dataset. delta_pct = (I - B)/B.
> +5% = "Carbon Positive" (above benchmark); within +/-5% = "Carbon Neutral"; < -5% = "Carbon Negative" (below benchmark). Not a legal compliance decision; say so in UI.

## M3 Anomaly detection (paper Sec. IV-D)
Per industry_id: sklearn IsolationForest(n_estimators=100, contamination=c, random_state=42). Features: [E_total, intensity], standardized per industry (StandardScaler). predict==-1 -> flagged. score = -score_samples. Industries with <12 rows: fall back to |z|>2 (method "zscore-fallback").
Severity: z = (E_total - mu_industry)/sigma_industry over the industry's full history (paper Eq.5); |z|>=2.5 High, >=1.5 Medium, else Low.
c modes: "reference"=0.10, "matched"=prevalence of anomaly_flag in the data (default when the column exists; else 0.10), or a number.
Evaluation vs anomaly_flag: precision, recall, F1, ROC-AUC (using score), confusion {tp,fp,tn,fn}; computed (a) in-sample (paper protocol) and (b) time-split (first 2/3 of each industry's months train, last 1/3 scored), each for BOTH reference and matched c.
dominant_source = the largest of the four source emissions in that record.

## M4 Recommendations (paper Eq.6, normalized)
Trigger: record is flagged OR Carbon Positive. Candidates = rules for the dominant source + second-largest source + REN_MIX if triggered. Savings per rule: co2_kg_saved = pct * source_emissions_kg ; cost_inr_saved = pct * source_quantity * tariff (electricity quantity = kWh*(1-ren)).
Rules (pct): ELEC_VFD "Install variable-frequency drives on motors and compressors" 8%; ELEC_COMPRESSOR "Cut compressor idle time with load/unload control" 5%; ELEC_PFC_LED "Power-factor correction and LED retrofit" 3%; DSL_DG "Optimize DG-set loading and shift load to grid" 10%; DSL_FLEET "Route planning and idling control for fleet" 6%; COAL_BOILER "Boiler tune-up and economizer installation" 7%; COAL_BIOMASS "Biomass co-firing" 10%; LPG_BURNER "Burner tuning and waste-heat recovery" 6%; LPG_PNG "Switch to piped natural gas" 4%.
REN_MIX "Raise renewable share to the sector median": only if renewable_energy_ratio < sector_median_ratio - 0.10; co2 = (median_ratio - ratio)*kWh*0.82; cost = (median_ratio - ratio)*kWh*1.0.
Tariffs INR (assumptions, shown as such): electricity 8.0/kWh, diesel 92/L, coal 7.5/kg (x1000 per tonne), LPG 95/kg.
priority = 0.6*norm(co2_kg_saved) + 0.4*norm(cost_inr_saved), min-max normalized across that record's candidates (1.0 if all equal). Also return raw values. Keep top 3 by priority. Every rec carries confidence "assumption-based".

## calc-service API (header x-internal-key required except /health)
GET /health ; GET /v1/config (factors, weights, tariffs, rules, model params)
POST /v1/analyze {rows:[raw CSV rows], contamination:"matched"|"reference"|number, evaluate:true} ->
 {benchmarks:{sector:{median_intensity, median_renewable}}, contamination_used,
  rows:[{industry_id, month, emissions_kg:{electricity,diesel,coal,lpg,total}, intensity, benchmark_intensity, delta_pct, compliance_status, anomaly:{flag, score, z, severity, method}, dominant_source, recommendations:[{rule_id, source, title, co2_kg_saved, cost_inr_saved, priority, co2_norm, cost_norm, confidence}]}],
  metrics:{reference:{contamination, in_sample:{precision,recall,f1,roc_auc,confusion}, time_split:{...}}, matched:{...}}}
POST /v1/quick {record:{sector, electricity_kwh, diesel_liters, coal_tons, lpg_kg, production_volume_units, renewable_energy_ratio}, benchmark:{median_intensity, median_renewable}} -> same row shape without anomaly (anomaly:null).

## data-service API (behind gateway, JWT required; admin = role "admin")
GET /data/meta ; GET /data/industries ; GET /data/records?industry_id&sector&state&from&to&page&limit
POST /data/upload (admin, multipart CSV, mode=replace|append; validates columns; marks analysis stale)
POST /analysis/run (admin) {contamination} ; also runs automatically after seeding
GET /analysis/summary?sector&state&from&to ; GET /analysis/trends?group_by=total|sector|source&sector&state&from&to
GET /analysis/industry/:id ; GET /analysis/anomalies?severity&sector&industry_id&flagged_only ; GET /analysis/compliance ; GET /analysis/metrics ; POST /analysis/quick
GET /recommendations?status&industry_id&sector&limit ; PATCH /recommendations/:rec_id {status: open|accepted|done|dismissed}
rec_id = "<industry_id>|<month>|<rule_id>" (stable across re-runs). Mongo collections: records, results, benchmarks, runs, rec_status.
## auth-service/gateway
POST /api/auth/register {name,email,password} (role "user"), POST /api/auth/login -> {token,user}, GET /api/auth/me. bcrypt, JWT. Seeded admin: admin@carbonsense.local / Admin@123. Public: register, login, GET /api/health. Everything else needs a Bearer token.

## Frontend design system (must NOT look AI-generated)
Plain CSS with CSS variables (no Tailwind, no UI kit). Light, paper-like: bg #F6F5F1, surface #FFFFFF, ink #16181A, muted #6B6F73, border #E3E0D8, accent deep green #1F6F4A. Status colors, muted: Carbon Positive #B4532A (terracotta), Neutral #8A8F94, Negative #1F6F4A. Severity: Low #8A8F94, Medium #C08A1E, High #B4532A.
Fonts via @fontsource: IBM Plex Sans (UI) and IBM Plex Mono (numbers, tabular-nums). Flat cards: 1px border, 6px radius, NO shadows, NO gradients, NO glassmorphism, NO emoji, NO purple/blue neon, no oversized rounded pills. Left text-first sidebar with small lucide-react icons, thin top bar, generous whitespace, small-caps section labels. Charts: Recharts, thin 1.5px lines, minimal gridlines, custom tooltips, brush for time ranges, 150-200ms CSS transitions only. Numbers count up once on load. Every page needs loading skeletons, empty states, error states. Desktop-first (>=1024px).
Footer/methodology disclosure: "Dataset: carbon_compliance_india_full.csv. Emission factors, tariffs and benchmarks are project-defined implementation values, not audited regulatory values."

## Session protocol (every agent, every session)
1) Read CONTEXT.md, PROGRESS.md, starting.md first. 2) Work only on your assigned part; do not rewrite other parts' files except to fix a bug (log it). 3) Follow contracts exactly; any contract change must be written under "Contract changes" below and in PROGRESS.md. 4) Run what you build and fix errors before finishing. 5) Before finishing or when tokens run low, update your PROGRESS.md section and starting.md.
## Contract changes
(none yet)
