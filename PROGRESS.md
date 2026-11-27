# CarbonSense — Progress Tracker

## Part 0: Project scaffold & documentation
- **Status:** done
- **Files created:** `CONTEXT.md`, `PROGRESS.md`, `starting.md`, `package.json`, folder structure (`data/`, `services/gateway/`, `services/auth-service/`, `services/data-service/`, `services/calc-service/`, `frontend/`)
- **Endpoints/Components:** n/a
- **Decisions:** No Docker anywhere. Plain JavaScript ES modules for Node services. Plain JavaScript JSX (no TypeScript) for frontend. Django + DRF for calc-service. Root `package.json` uses `concurrently` to run gateway, auth, data, and frontend together; Django runs separately.
- **Known issues:** none
- **Next steps:** Part 1

---

## Part 1: Calculation Engine (calc-service)
- **Status:** done
- **Files created:**
  - `services/calc-service/manage.py`
  - `services/calc-service/requirements.txt`
  - `services/calc-service/.env`, `services/calc-service/.env.example`
  - `services/calc-service/carbonsense_calc/__init__.py`, `settings.py`, `urls.py`, `wsgi.py`
  - `services/calc-service/engine/__init__.py`, `apps.py`, `config.py` (M1-M4 constants), `emissions.py` (M1), `compliance.py` (M2), `anomaly.py` (M3 IsolationForest + z-score), `evaluation.py` (precision/recall/F1/ROC-AUC/confusion), `recommend.py` (M4 prioritized rules), `pipeline.py` (orchestrator), `middleware.py` (`x-internal-key` security), `views.py` (DRF endpoints), `urls.py`, `tests.py`
- **Endpoints/Components:**
  - `GET /health` — public service health check
  - `GET /v1/config` — factors, tariffs, rules, model hyperparameters (internal key required)
  - `POST /v1/analyze` — full dataset batch analysis with M1-M4 and evaluation metrics
  - `POST /v1/quick` — single-record lightweight analysis without anomaly model
- **Decisions:**
  - Kept computational and ML logic in pure Python modules (`config.py`, `emissions.py`, `compliance.py`, `anomaly.py`, `evaluation.py`, `recommend.py`, `pipeline.py`), decoupled from Django.
  - Used SQLite dummy database to eliminate database overhead while satisfying Django requirements.
  - Applied per-industry `IsolationForest(n_estimators=100, random_state=42)` with `StandardScaler`; fallback to `|z| > 2` for industries with < 12 records.
  - Evaluated both in-sample and time-split (first 2/3 train, last 1/3 test) for both reference (0.10) and matched (~0.2194) contamination.
  - Handled NaN/inf float sanitization so all API output is valid JSON.
- **Verification & Test Results:**
  - M1 hand-computed: 1,000 kWh, ren=0.2 -> 656 kg CO2e, intensity=6.56 (Passed).
  - M2 band edges (+/-5% sector median): Carbon Positive, Carbon Neutral, Carbon Negative (Passed).
  - Full CSV run (`data/carbon_compliance_india_full.csv`, 1,080 rows across 30 industries & 6 sectors):
    - Cement: median_intensity=104.1126, median_renewable=0.11
    - Chemical / Pharma: median_intensity=12.6807, median_renewable=0.11
    - Food Processing: median_intensity=2.7565, median_renewable=0.11
    - Paper & Pulp: median_intensity=121.8274, median_renewable=0.11
    - Steel / Iron: median_intensity=1081.6360, median_renewable=0.11
    - Textile: median_intensity=4.8188, median_renewable=0.11
    - Matched Contamination (0.2194):
      - In-sample: Precision=0.8208, Recall=0.8312, **F1=0.8260**, ROC-AUC=0.9739 (matches expected ~0.75-0.85)
      - Time-split: Precision=0.7927, Recall=0.8125, **F1=0.8025**, ROC-AUC=0.9421
    - Reference Contamination (0.1000):
      - In-sample: Precision=0.9917, Recall=0.5021, F1=0.6667, ROC-AUC=0.9739
      - Time-split: Precision=1.0000, Recall=0.6375, F1=0.7786, ROC-AUC=0.9421
- **Known issues:** none
- **Next steps:** Part 2

---

## Part 2: Authentication Service & Gateway
- **Status:** done
- **Files created:**
  - `services/auth-service/package.json`
  - `services/auth-service/.env`, `services/auth-service/.env.example`
  - `services/auth-service/models/User.js`
  - `services/auth-service/index.js`
  - `services/auth-service/test/auth.test.js`
  - `services/gateway/package.json`
  - `services/gateway/.env`, `services/gateway/.env.example`
  - `services/gateway/index.js`
  - `services/gateway/test/gateway.test.js`
- **Endpoints/Components:**
  - **auth-service (:5001)**:
    - `GET /health` — service health & database connectivity
    - `POST /auth/register` — name, email, password (>=8 chars) validation; role always "user"; returns JWT & sanitized user
    - `POST /auth/login` — authentication returning JWT & user; validates credentials against bcrypt password_hash
    - `GET /auth/me` — Bearer JWT validation; returns authenticated user profile
  - **gateway (:5000)**:
    - `GET /api/health` — public aggregated health check across auth-service and data-service
    - `POST /api/auth/register`, `POST /api/auth/login` — public endpoints proxied to auth-service
    - `GET /api/auth/me` — Bearer JWT protected endpoint proxied to auth-service
    - `POST /api/data/upload`, `POST /api/analysis/run` — gateway-enforced admin-only routes (403 if role != "admin")
    - `/api/data/*`, `/api/analysis/*`, `/api/recommendations/*` — Bearer JWT protected proxies stripping `/api` and injecting `x-user-id`, `x-user-role`, `x-internal-key`
- **Decisions:**
  - Built with Node.js + Express using plain JavaScript ES modules (`"type": "module"`), no TypeScript.
  - Automatically seeds default admin (`admin@carbonsense.local` / `Admin@123`, role: `admin`) on auth-service startup if missing.
  - Sanitized User schema projections to ensure `password_hash` is never exposed in API responses.
  - Excluded request body parsing middleware (`express.json()`) from gateway to guarantee unbuffered multipart/streaming pass-through.
  - Configured temporary stub response in gateway proxy error handler for data-service (`ECONNREFUSED` / `ENOTFOUND` returns 200 with forward metadata) to allow verification of admin gates before Part 3 data-service implementation.
- **Verification & Test Results:**
  - `services/auth-service`: 8/8 automated test cases passed (`npm test`).
  - `services/gateway`: 8/8 automated test cases passed (`npm test`).
  - End-to-end curl verification on live servers:
    - `GET /api/health` -> HTTP 200 (auth status "ok", data status "unavailable (scheduled in Part 3)")
    - `POST /api/auth/register` -> HTTP 201 with `{ token, user: { id, name, email, role: "user" } }`
    - `POST /api/auth/login` -> HTTP 200 for user and admin
    - `GET /api/auth/me` with Bearer token -> HTTP 200 with profile
    - Protected route without token -> HTTP 401 UNAUTHORIZED
    - User on `POST /api/data/upload` and `POST /api/analysis/run` -> HTTP 403 FORBIDDEN
    - Admin on `POST /api/data/upload` and `POST /api/analysis/run` -> HTTP 200 PASSES with injected `x-user-id`, `x-user-role`, `x-internal-key`
- **Known issues:** none
- **Next steps:** Part 3 (data-service: MongoDB models, CSV ingestion, calc-service proxying)

---

## Part 3: Data Orchestration & Analytical Aggregation (data-service)
- **Status:** done
- **Files created:**
  - `services/data-service/package.json`
  - `services/data-service/.env`, `services/data-service/.env.example`
  - `services/data-service/models/Record.js`
  - `services/data-service/models/Result.js`
  - `services/data-service/models/Benchmark.js`
  - `services/data-service/models/Run.js`
  - `services/data-service/models/RecStatus.js`
  - `services/data-service/services/calcClient.js`
  - `services/data-service/services/pipeline.js`
  - `services/data-service/seed.js`
  - `services/data-service/routes/data.js`
  - `services/data-service/routes/analysis.js`
  - `services/data-service/routes/recommendations.js`
  - `services/data-service/index.js`
  - `services/data-service/test/data.test.js`
- **Endpoints/Components:**
  - `GET /health` — health check reporting Mongo and calc-service status
  - `GET /data/meta` — distinct sectors, states, industry metadata, date range, total record count, and latest run
  - `GET /data/industries` — aggregated industry summaries with individual record counts
  - `GET /data/records` — filtered, sorted, and paginated raw operational records
  - `POST /data/upload` — admin-only multipart CSV ingestion (replace or append) with column validation and run invalidation
  - `POST /analysis/run` — admin-only orchestrator running full dataset M1-M4 ML analysis against calc-service
  - `GET /analysis/summary` — chart-ready KPIs: total emissions (t), avg intensity, anomaly count & pct, compliance distribution, source share %, savings available (latest month top recs for flagged/positive), and previous period deltas
  - `GET /analysis/trends` — monthly time series aggregated by total, sector, or source in tCO2e
  - `GET /analysis/industry/:id` — single-industry historical monthly profile, latest compliance status, and flagged-month recommendations
  - `GET /analysis/compliance` — sector benchmarks + classification counts + avg intensity, alongside per-industry latest status
  - `GET /analysis/anomalies` — prioritized anomaly detections matched against ground truth (`confusion_match`: TP, FP, FN, TN)
  - `GET /analysis/metrics` — latest run evaluation metrics (reference and matched contamination, in-sample and time-split) and model configuration
  - `POST /analysis/quick` — fast single-record evaluation referencing sector benchmarks stored in MongoDB
  - `GET /recommendations` — flattened candidate recommendations sorted by priority desc, attaching user review status
  - `PATCH /recommendations/:rec_id` — persists recommendation workflow state (`open`, `accepted`, `done`, `dismissed`)
- **Decisions:**
  - Node.js + Express with plain JavaScript ES modules (`"type": "module"`), using Mongoose for MongoDB data modeling (`carbonsense_data`).
  - Separated operational records (`records`) from calculated analytics (`results`), benchmarks (`benchmarks`), pipeline execution records (`runs`), and review statuses (`rec_status`), preserving user recommendation triage across re-runs.
  - Zero calculation in data-service: all emissions, intensities, benchmarks, IsolationForest scores, and recommendation rankings originate strictly from `calc-service`.
  - Implemented auto-seeding on service startup when `records` collection is empty.
  - Configured robust 502 handling (`CALC_SERVICE_UNAVAILABLE`) when `calc-service` is unreachable or times out.
- **Verification & Test Results:**
  - `services/data-service`: 14/14 automated test cases passed (`npm test`).
  - Seeding with canonical `data/carbon_compliance_india_full.csv`: 1,080 records, 30 industries, 6 sectors.
  - End-to-end integration via Gateway (:5000) verified:
    - `GET /api/health`:
      ```json
      {
        "status": "ok",
        "service": "gateway",
        "services": {
          "auth": { "status": "ok", "service": "auth-service", "database": "connected" },
          "data": { "status": "ok", "service": "data-service", "database": "connected", "calc_service": "ok" }
        }
      }
      ```
    - `GET /api/data/meta`:
      ```json
      {
        "sectors": ["Cement", "Chemical / Pharma", "Food Processing", "Paper & Pulp", "Steel / Iron", "Textile"],
        "states": ["Andhra Pradesh", "Bihar", "Chhattisgarh", "Gujarat", "Jharkhand", "Kerala", "Madhya Pradesh", "Maharashtra", "Odisha", "Punjab", "Rajasthan", "Tamil Nadu", "Telangana", "West Bengal"],
        "industries": [{ "industry_id": "IND_CEM_01", "industry_name": "Bharat Cement Ltd", "sector": "Cement", "state": "Rajasthan", "record_count": 36 }],
        "date_range": { "from": "2021-01", "to": "2023-12" },
        "total_records": 1080,
        "latest_run": { "run_id": "run_1793042789614", "contamination_used": 0.2194, "row_count": 1080, "industry_count": 30, "status": "completed" }
      }
      ```
    - `GET /api/analysis/summary`:
      ```json
      {
        "total_emissions_t": 3805004.615,
        "avg_intensity": 207.1428,
        "anomaly_count": 240,
        "anomaly_pct": 22.22,
        "record_count": 1080,
        "industry_count": 30,
        "compliance_counts": { "positive": 195, "neutral": 686, "negative": 199 },
        "source_share": { "electricity": 13.69, "diesel": 1.34, "coal": 84.76, "lpg": 0.2 },
        "savings_available": { "co2_kg": 2739818.05, "cost_inr": 11357909.89 },
        "previous_period": { "emissions_delta_pct": null, "intensity_delta_pct": null }
      }
      ```
    - `GET /api/analysis/trends?group_by=source`:
      ```json
      {
        "group_by": "source",
        "series": [
          { "month": "2021-01", "electricity": 13789.271, "diesel": 1538.465, "coal": 95323.8, "lpg": 216.58, "total": 110868.116 },
          { "month": "2021-02", "electricity": 12053.155, "diesel": 1406.973, "coal": 79513.94, "lpg": 217.007, "total": 93191.075 }
        ]
      }
      ```
    - `GET /api/analysis/compliance`:
      ```json
      {
        "sectors": [
          { "sector": "Cement", "benchmark_intensity": 104.1126, "median_renewable": 0.11, "positive_count": 11, "neutral_count": 144, "negative_count": 25, "avg_intensity": 98.18, "total_records": 180 }
        ],
        "industries": [
          { "industry_id": "IND_CEM_01", "industry_name": "Bharat Cement Ltd", "sector": "Cement", "state": "Rajasthan", "latest_month": "2023-12", "compliance_status": "Carbon Neutral", "intensity": 99.82 }
        ]
      }
      ```
    - `GET /api/analysis/anomalies?flagged_only=true`:
      ```json
      {
        "total": 240,
        "anomalies": [
          {
            "industry_id": "IND_PAP_29",
            "industry_name": "Gujarat Pulp",
            "sector": "Paper & Pulp",
            "month": "2023-12",
            "emissions_t": 8556.072,
            "intensity": 185.8965,
            "anomaly": { "flag": 1, "score": 0.7544, "z": 2.4291, "severity": "Medium", "method": "isolation-forest" },
            "anomaly_flag": 1,
            "confusion_match": "TP"
          }
        ]
      }
      ```
    - `POST /api/analysis/quick`:
      ```json
      {
        "emissions_kg": { "electricity": 389500, "diesel": 26800, "coal": 4840000, "lpg": 0, "total": 5256300 },
        "intensity": 105.126,
        "benchmark_intensity": 104.1126,
        "delta_pct": 0.0097,
        "compliance_status": "Carbon Neutral",
        "anomaly": null
      }
      ```
    - `GET /api/recommendations?limit=1`:
      ```json
      {
        "total": 605,
        "limit": 1,
        "data": [
          {
            "rec_id": "IND_CEM_01|2021-01|COAL_BIOMASS",
            "industry_id": "IND_CEM_01",
            "sector": "Cement",
            "month": "2021-01",
            "rule_id": "COAL_BIOMASS",
            "title": "Biomass co-firing",
            "co2_kg_saved": 536514,
            "cost_inr_saved": 1662750,
            "priority": 1,
            "status": "open"
          }
        ]
      }
      ```
    - `PATCH /api/recommendations/IND_CEM_01%7C2021-01%7CCOAL_BIOMASS`:
      ```json
      { "success": true, "rec_id": "IND_CEM_01|2021-01|COAL_BIOMASS", "status": "accepted", "updated_by": "admin-1" }
      ```
    - `POST /api/data/upload` (multipart CSV pass-through):
      ```json
      { "success": true, "message": "Data successfully uploaded/appended", "mode": "append", "row_count": 1, "status": "stale" }
      ```
- **Known issues:** none
- **Next steps:** Part 4

---

## Part 4: Frontend Foundation & App Shell
- **Status:** done
- **Files created:**
  - `frontend/package.json`
  - `frontend/vite.config.js`
  - `frontend/.env`, `frontend/.env.example`
  - `frontend/index.html`
  - `frontend/src/main.jsx`, `frontend/src/App.jsx`
  - `frontend/src/styles/tokens.css`, `frontend/src/styles/global.css`
  - `frontend/src/utils/formatters.js`, `frontend/src/utils/colors.js`, `frontend/src/utils/constants.js`
  - `frontend/src/api/client.js`, `frontend/src/api/mockData.js`, `frontend/src/api/auth.js`, `frontend/src/api/data.js`, `frontend/src/api/analysis.js`, `frontend/src/api/recommendations.js`
  - `frontend/src/context/AuthContext.jsx`, `frontend/src/context/FilterContext.jsx`
  - `frontend/src/components/ui/Card.jsx`, `KpiCard.jsx`, `StatusChip.jsx`, `SeverityChip.jsx`, `Button.jsx`, `Select.jsx`, `DateRangeFilter.jsx`, `Table.jsx`, `Skeleton.jsx`, `EmptyState.jsx`, `ErrorState.jsx`, `Tooltip.jsx`, `PageHeader.jsx`, `SectionLabel.jsx`
  - `frontend/src/components/layout/Sidebar.jsx`, `TopBar.jsx`, `GlobalFilterBar.jsx`, `AppLayout.jsx`
  - `frontend/src/pages/auth/LoginPage.jsx`, `RegisterPage.jsx`, `ProtectedRoute.jsx`, `AdminRoute.jsx`
  - `frontend/src/pages/OverviewPage.jsx`, `IndustriesPage.jsx`, `IndustryDetailPage.jsx`, `AnomaliesPage.jsx`, `CompliancePage.jsx`, `RecommendationsPage.jsx`, `ModelEvaluationPage.jsx`, `CalculatorPage.jsx`, `DataManagementPage.jsx`, `MethodologyPage.jsx`, `NotFoundPage.jsx`
- **Endpoints/Components:**
  - **Component Hierarchy & Routing**:
    - React Router v6 setup with route guards: `ProtectedRoute` (redirects unauthenticated users to `/login`) and `AdminRoute` (restricts `/data` to role `admin`).
    - Placeholder views for every page (`Overview`, `Industries`, `IndustryDetail`, `Anomalies`, `Compliance`, `Recommendations`, `ModelEvaluation`, `Calculator`, `DataManagement`, `Methodology`, `NotFound`).
  - **Design System & Tokens**:
    - Light, paper-like background (`#F6F5F1`), crisp surface (`#FFFFFF`), dark ink (`#16181A`), muted grey (`#6B6F73`), and deep industrial green accent (`#1F6F4A`).
    - Tabular figures (`tnum`) enabled globally for IBM Plex Mono numbers and data tables.
    - Flat cards: 1px border, 6px radius, no drop shadows, no gradients, no glassmorphism, no emoji.
    - Status badges: Terracotta for Carbon Positive (`#B4532A`), Neutral grey (`#8A8F94`), Green for Carbon Negative (`#1F6F4A`).
  - **Design System Primitives**:
    - `KpiCard`: uppercase label, big mono value with once-only easeOutExpo count-up animation, unit tag, delta badge.
    - `Table`: sticky header, column sorting (asc/desc), dense mode, tabular-nums formatting.
    - `DateRangeFilter`: month pickers ("YYYY-MM") with preset chips.
    - `Skeleton`, `EmptyState`, `ErrorState`, `StatusChip`, `SeverityChip`, `Button`, `Select`, `PageHeader`, `SectionLabel`.
  - **App Shell & Context**:
    - Left text-first sidebar with 16px Lucide icons and version indicator.
    - Thin top bar displaying active model run status (`matched 0.219, 1,080 records`) and user menu with logout.
    - `AuthContext`: handles JWT lifecycle in `localStorage`, auto-login, profile synchronization with `/auth/me`, and 401 broadcast logouts.
    - `FilterContext`: synchronizes global filters (`sector`, `state`, `from`, `to`) and loads dataset metadata from `/data/meta`.
    - Methodology disclosure permanently rendered in the layout footer.
- **Decisions:**
  - Plain JavaScript JSX (`.jsx`) with Vite, avoiding TypeScript or heavy UI kits (Tailwind, Material UI, Shadcn) for a tailored, industrial editorial design.
  - Implemented a self-contained mock fallback mode (`VITE_USE_MOCK=true`) in `src/api/mockData.js` to allow offline testing of all routes without running backend microservices.
  - Used `Intl.NumberFormat('en-IN')` for Indian currency and numeric formatting across all KPI values and tables.
- **Verification & Test Results:**
  - Production build (`npm run build`) succeeded in 2.42s (1,621 modules transformed, 0 bundle warnings).
  - Vite dev server (`npm run dev`) verified serving on `http://127.0.0.1:5173/`.
  - Seeded admin authentication (`admin@carbonsense.local` / `Admin@123`) verified working against live Gateway (:5000).
- **Known issues:** none
- **Next steps:** Part 5 (Visualizations & Core Pages: Recharts integration for Overview trends, Industries directory, Anomalies table, Compliance matrix, Recommendations triage)

---

## Part 5: Core Visualizations & Facilities Directory
- **Status:** done
- **Files created:**
  - `frontend/src/pages/OverviewPage.jsx`
  - `frontend/src/pages/IndustriesPage.jsx`
  - `frontend/src/pages/IndustryDetailPage.jsx`
- **Files modified:**
  - `services/data-service/routes/data.js` (enhanced `/data/industries` with employees, latest emissions, intensity, delta %, status, anomalies count, and sparkline series)
  - `services/data-service/routes/analysis.js` (enhanced `/analysis/industry/:id` with employees, latest emissions, dominant source, and recommendations)
  - `frontend/src/api/mockData.js` (enriched mock datasets for offline mode compatibility)
- **Endpoints/Components:**
  - `OverviewPage.jsx`:
    - Run status strip: displays model contamination mode (`matched 0.219`), 1,080 records, 30 facilities, and admin "Re-run Analysis" trigger with animated status feedback.
    - 5 KPI cards with count-up animations: Total emissions (tCO2e) with period delta, Average carbon intensity (kg/unit) with delta, Anomalies flagged count & %, Carbon Positive records count & %, and Available savings (kg CO2e & INR per month from top latest recommendations).
    - Chart 1 (wide): Monthly emissions trajectory (tCO2e) with toggle between Total Area and Stacked Sector views, plus interactive time range Brush.
    - Chart 2: Emissions by source (electricity, diesel, coal, LPG) as horizontal bars with percentage shares.
    - Chart 3: Compliance mix by sector as stacked horizontal bars (Carbon Positive / Neutral / Negative), interactive and clickable to filter by sector.
    - Chart 4: Top 8 facilities by average intensity vs sector benchmark with benchmark reference lines.
    - Anomaly table: Latest 8 flagged anomalies (month, industry, sector, severity chip, z-score, dominant source) with deep-link navigation to facility detail.
  - `IndustriesPage.jsx`:
    - Searchable directory supporting fuzzy filtering across facility name, ID, sector, and state.
    - Multi-column sortable table (facility, sector, state, employees, latest emissions tCO2e, intensity, delta %, status chip, anomaly count).
    - Lightweight inline SVG sparkline rendering historical 36-month emissions trajectory per facility.
    - Row-click navigation linking directly to `/industries/:id`.
  - `IndustryDetailPage.jsx` (`/industries/:id`):
    - Facility profile header: facility name, unique ID badge, sector, state, and employee count.
    - 5 KPI cards: Latest emissions (tCO2e), Carbon intensity (kg/unit), Delta vs sector benchmark (%), Compliance status chip, and Anomalies count.
    - Chart A (wide): Emissions trajectory over time (tCO2e) with custom Recharts dots (Isolation Forest predicted anomalies as filled circles colored by High/Med/Low severity, ground-truth anomalies as outer hollow rings) and interactive range Brush.
    - Chart B: Stacked area chart by source (coal, electricity, diesel, LPG) in tCO2e.
    - Chart C: Carbon intensity line vs sector benchmark dashed line with shaded ±5% Carbon Neutral band (`ReferenceArea`).
    - Chart D: Renewable energy adoption ratio trajectory (%) over time.
    - Anomaly table: Monitored months table with E_total, intensity, z-score, severity chip, dominant fuel source, Isolation Forest score, and confusion matrix label match (TP, FP, FN, TN).
    - Interactive recommendation triage cards: Selecting an anomaly month reveals ranked decarbonization mitigation cards (title, fuel source tag, kg CO2e saved on left, INR saved on right, priority progress bar, "assumption-based" confidence badge, and live workflow status selector calling `recommendationsApi.patchStatus`).
    - Comprehensive loading skeletons, empty states, and error handling with retry triggers.
- **Decisions:**
  - Followed strict paper-like design system (`tokens.css`: `#F6F5F1` background, `#FFFFFF` surface, `#16181A` ink, `#1F6F4A` accent, terracotta `#B4532A`, neutral `#8A8F94`).
  - Zero browser-side emission or ML calculations: all data values, intensities, and recommendation candidates originate from backend microservices.
  - Charts rendered exclusively via Recharts with responsive containers and custom tooltips adhering to IBM Plex typography (`tabular-nums`).
- **Verification & Test Results:**
  - `calc-service`: 6/6 unit & end-to-end ML tests passed (`manage.py test engine.tests`).
  - `data-service`: 14/14 automated tests passed (`npm test`).
  - `auth-service`: 8/8 automated tests passed (`npm test`).
  - `gateway`: 8/8 automated tests passed (`npm test`).
  - `frontend`: Production build passed (`npm run build`, 2,424 modules transformed, 0 errors).
- **Known issues:** none
- **Next steps:** Part 6 (Anomalies page, Compliance page, Recommendations triage page)

---

## Part 6: Specialized Analytical Views, Model Evaluation & Admin
- **Status:** done
- **Files created/updated:**
  - `frontend/src/pages/AnomaliesPage.jsx`
  - `frontend/src/pages/CompliancePage.jsx`
  - `frontend/src/pages/RecommendationsPage.jsx`
  - `frontend/src/pages/ModelEvaluationPage.jsx`
  - `frontend/src/pages/CalculatorPage.jsx`
  - `frontend/src/pages/DataManagementPage.jsx`
  - `frontend/src/pages/MethodologyPage.jsx`
- **Endpoints/Components:**
  - `AnomaliesPage.jsx`:
    - Filters: severity (`High`, `Medium`, `Low`), `sector`, `industry`, and `flagged_only` toggle.
    - Summary strip: counts by severity (`High`, `Medium`, `Low`) and evaluation confusion match counts (`TP`, `FP`, `FN`, `TN`).
    - Recharts scatter plot: `z-score` on X-axis vs `intensity` (kg CO2e/unit) on Y-axis, dots colored by severity with outer hollow rings for ground-truth labels (`anomaly_flag === 1`).
    - Dense table: paginated (20 per page) with `month`, `industry` (clickable link to facility profile), `sector`, `E_total tCO2e`, `intensity`, `z`, `severity chip`, `dominant source`, `IF score`, and `confusion match badge` (`TP`/`FP`/`FN`/`TN`).
  - `CompliancePage.jsx`:
    - One-line classification explanation banner: "Facilities with operational intensity within ±5% of sector median are classified as Carbon Neutral; above +5% as Carbon Positive; below -5% as Carbon Negative", alongside the official notice: "Analytical compliance proxy, not a legal determination."
    - Sector benchmark table: median intensity, median renewable ratio, positive/neutral/negative counts, avg intensity, and record count per sector.
    - Bar chart: comparing sector average intensity vs median benchmark baseline (kg CO2e/unit).
    - Donut chart: dataset-wide class distribution across 1,080 records (`Carbon Positive`, `Carbon Neutral`, `Carbon Negative`).
    - Industries directory table: latest reported month, intensity, benchmark, delta %, and compliance status chip with row-click navigation to `/industries/:id`.
  - `RecommendationsPage.jsx`:
    - Ranked decarbonization action board with status (`all`, `open`, `accepted`, `done`, `dismissed`), sector, and facility filters.
    - Top summary strip: aggregated abatement (`tCO2e/mo` & `kg CO2e`) and cost savings (`₹ INR/mo`) for `Accepted` (active plan) and `Done` (implemented) measures.
    - Interactive recommendation cards: title, fuel source tag (`coal`, `electricity`, `diesel`, `lpg`), facility name and ID, month, `kg CO2e saved/mo` on the left (with `tCO2e` conversion), `INR saved/mo` on the right (en-IN), composite priority progress bar with raw and normalized hover scores, `"assumption-based"` tag, and live 4-state workflow selector (`open`, `accepted`, `done`, `dismissed`) with optimistic UI update and `PATCH /recommendations/:rec_id` persistence.
  - `ModelEvaluationPage.jsx`:
    - Segmented toggle: `"Matched (label prevalence ~21.9%)"` vs `"Reference (10.0% standard)"`.
    - Metric tiles: `Precision` (%), `Recall` (%), `F1 Score`, and `ROC-AUC` with secondary time-split performance indicators.
    - Confusion matrix: clean 2x2 grid reporting counts for `True Positive (TP)`, `False Positive (FP)`, `False Negative (FN)`, and `True Negative (TN)`.
    - Grouped bar chart: side-by-side comparison of In-Sample vs Time-Split for all 4 primary metrics.
    - Model card block: algorithm specifications (Isolation Forest, 100 estimators, features `[E_total, intensity]`, per-industry StandardScaler, seed 42) and methodological note clarifying that in-sample follows research paper protocol while time-split tests forward out-of-time generalizability.
  - `CalculatorPage.jsx`:
    - Manual operational simulation form: sector selection, electricity (kWh), renewable share (0.0-1.0), diesel (L), coal (t), LPG (kg), and production volume units, with quick-load presets for Cement, Textile, and Steel.
    - Backend integration: submits form directly to `POST /analysis/quick` (zero browser math).
    - Results panel: total footprint in `tCO2e`, `StatusChip`, operational intensity vs sector median with delta %, source emission percentage breakdown bars, top 3 ranked recommendations, and mathematical M1 formula walkthrough with user's substituted numbers.
  - `DataManagementPage.jsx` (Admin only):
    - Database summary cards: source dataset filename (`carbon_compliance_india_full.csv`), total records (1,080), facilities (30), sectors (6), and date range (2021-01 to 2023-12).
    - CSV drag-and-drop upload form: supports `replace` (clean re-initialization) and `append` modes with validation error handling via `POST /data/upload`.
    - ML Pipeline execution orchestrator: contamination selector (`matched`, `reference`, `custom`) triggering `POST /analysis/run` with latest run metadata (`run_id`, row count, contamination parameter).
  - `MethodologyPage.jsx`:
    - Formal mathematical equations for M1 (Eq. 1-3), M2 (Eq. 4), M3 (Eq. 5), and M4 (Eq. 6) displayed in clean monospaced blocks.
    - Constants catalog table: emission multipliers, assumed energy tariffs (INR), and decarbonization rule parameters fetched from `GET /v1/config`.
    - CSS-styled horizontal pipeline architecture flowchart (`Ingest` &rarr; `M1` &rarr; `M2` &rarr; `M3` &rarr; `M4` &rarr; `Dashboard`).
    - Standard disclosure text from `CONTEXT.md` and detailed analytical limitations block.
- **Decisions:**
  - Preserved strict adherence to paper-like design tokens (`tokens.css`: `#F6F5F1` background, `#FFFFFF` card surfaces, `#16181A` ink, `#1F6F4A` accent, terracotta `#B4532A`, neutral `#8A8F94`).
  - Zero browser-side calculation of emissions, compliance deltas, or ML predictions: all calculated outputs originate strictly from `calc-service` and `data-service`.
  - Recharts used for all scatter, bar, and donut charts with custom tooltip styling and IBM Plex Mono tabular figures.
- **Verification & Test Results:**
  - `frontend`: Production build passed (`npm run build`, 2,423 modules transformed, 0 errors).
  - `data-service`: 14/14 automated tests passed (`npm test`).
  - `calc-service`: 6/6 tests passed (`python manage.py test engine.tests`).
  - `auth-service`: 8/8 tests passed (`npm test`).
  - `gateway`: 8/8 tests passed (`npm test`).
- **Known issues:** none
- **Next steps:** Part 7

---

## Part 7: Final Integration, Verification & Demonstration
- **Status:** done
- **Files created/updated:**
  - `scripts/smoke_test.js` (comprehensive 14-step microservice integration & data consistency validator)
  - `DEMO.md` (complete 5-minute panel presentation walkthrough, click paths, figures, and Q&A defense guide)
  - `starting.md` (streamlined quick-start instructions with dual-terminal workflow and error-free local setup)
  - `package.json` (added `"test:smoke": "node scripts/smoke_test.js"` script)
- **Endpoints/Components & Verifications:**
  - **Automated Smoke Test (`scripts/smoke_test.js`)**:
    - Validates gateway health aggregator (`GET /api/health`).
    - Authenticates administrative user (`POST /api/auth/login`) with JWT generation.
    - Executes full M1-M4 mathematical and ML pipeline against `calc-service` (`POST /api/analysis/run`).
    - Verifies aggregated KPIs and historical series (`/api/analysis/summary`, `/api/analysis/trends`).
    - Validates 30 facilities directory with trend sparklines (`/api/data/industries`).
    - Checks detailed facility longitudinal profile (`/api/analysis/industry/IND_CEM_01`).
    - Verifies 240 flagged anomalies with TP/FP/FN/TN confusion matches (`/api/analysis/anomalies`).
    - Validates sector benchmark median matrix and facility classification (`/api/analysis/compliance`).
    - Checks in-sample and time-split model evaluation metrics (`/api/analysis/metrics`).
    - Retrieves candidate decarbonization recommendations (`/api/recommendations`).
    - Exercises recommendation triage status (`PATCH /api/recommendations/:rec_id`); the audit revision restores the original status after the check.
    - Executes interactive operational simulation calculator (`POST /api/analysis/quick`).
    - Mathematical consistency: the audit revision compares service counts with current metadata instead of assuming 1,080 rows, 30 facilities, or 36 months.
  - **Walkthrough Demonstration (`DEMO.md`)**:
    - 5-minute timed walkthrough with exact click paths, UI coordinates, and specific empirical figures to cite.
    - Likely panel defense questions covering microservices rationale, stateless Django calculation design, Isolation Forest scoring, regulatory proxy limitations, and out-of-time generalizability.
  - **Dataset Enlargement Protocol**:
    - Detailed documentation for appending rows with the identical 14-column schema via the admin `/data` page or seed script, followed by automated re-analysis.
- **Decisions:**
  - Preserved the zero-browser calculation contract: all emissions, benchmark deltas, Isolation Forest scores, and recommendation rankings originate strictly from backend microservices.
  - Previous visual verification was reported during Part 7; browser rendering was not repeated in the 2026-10-27 repository audit.
- **Verification & Test Results:**
  - `smoke_test.js`: **14/14 checks were reported as passed during Part 7**; the revised smoke script was not run in the 2026-10-27 audit because gateway and calc-service were stopped.
  - `calc-service`: **6/6 tests passed** (`manage.py test engine.tests`).
  - `data-service`: **14/14 tests passed** (`npm test`).
  - `auth-service`: **8/8 tests passed** (`npm test`).
  - `gateway`: **8/8 tests passed** (`npm test`).
  - `frontend`: Production build passed (`npm run build`, 2,423 modules transformed, 0 errors).
- **Known issues:** none
- **Enlarging the Dataset:**
  - Append new operational rows adhering to the canonical schema (`industry_id`, `industry_name`, `sector`, `state`, `month`, `electricity_kwh`, `diesel_liters`, `coal_tons`, `lpg_kg`, `production_volume_units`, `transport_distance_km`, `renewable_energy_ratio`, `num_employees`, `anomaly_flag`) via the `/data` page using **Append** mode, or append directly to `data/carbon_compliance_india_full.csv` and re-run `node services/data-service/seed.js`. Then trigger **Run Full Analysis Pipeline** on `/data` or via `POST /api/analysis/run`.
- **Next steps:** Ready for panel demonstration.

---

## Repository audit (2026-10-27)
- **Scope:** Re-read PT0, PT1, PT2, PT3, PT4, `p5` (PT5), PT6, PT7, plus `CONTEXT.md`, `PROGRESS.md`, `starting.md`, and `DEMO.md`; checked the corresponding service, frontend, and smoke-test code against those instructions.
- **Changes made:**
  - Calc API now validates every analysis row, finite numeric inputs, positive production volume, renewable ratio range, month format, evaluation-label values, quick-calculation benchmarks, and the `evaluate` type. Invalid data returns a 400 instead of being silently changed to zero.
  - CSV ingestion now rejects invalid months, duplicate industry/month keys, blank identifiers, invalid numeric values, nonpositive production, out-of-range renewable ratios, and nonbinary labels. Removed the machine-specific dataset path fallback.
  - Data uploads now reject unsupported modes and clear result/benchmark snapshots for both append and replace, so old analytics are not presented as current. Recommendation workflow state remains separately stored.
  - Frontend no longer invents a latest run or evaluation scores when no analysis exists; dashboard counts and facility descriptions use actual metadata. Calculator inputs are validated before submission.
  - Lazy-loaded frontend route pages, reducing the initial JavaScript bundle from about 806 kB to about 197 kB; chart code loads as a separate chunk.
  - Removed the gateway's temporary fake 200 response when data-service is down; health endpoints now report database/calculation-service availability accurately.
  - Node services now load their `.env` files relative to their own modules, so root `npm run dev` uses the documented service configuration. Updated smoke checks to discover current dataset counts and restore recommendation status after testing. Corrected the demo recommendation example against current calculation output and added complete fresh-install steps to `starting.md`.
- **Verification performed:** calc-service Django suite passed (6 tests, including real CSV analysis); gateway tests passed (8/8); auth-service tests passed (8/8); syntax checks passed for 83 non-generated JS/JSX/Python files; the current dataset parsed as 1,080 rows, 30 industries, 6 sectors, January 2021–December 2023; API checks confirmed a malformed second row and zero production return 400; Vite production build passed with route-level chunks. Root-directory imports also confirmed that each Node service reads its own configured `.env` values.
- **Known issues / verification limits:** Gateway and calc-service were not running, so live end-to-end smoke verification and browser visual checks were not performed. MongoDB is running and contains populated CarbonSense collections; Mongo-dependent test suites were not run because they delete/update stored recommendation state. Data-service auto-seed logs and tolerates an analysis failure if calc-service is unavailable at startup; start calc-service first or run analysis again afterward.
- **Project status:** These review fixes do not mean the product is complete. Continue with the remaining project work after reviewing this audit.
- **Follow-up fix:** Gateway CORS now accepts both `http://localhost:5173` and `http://127.0.0.1:5173`; the service `.env`, example, context, and startup docs were updated. Gateway tests pass (8/8), and an OPTIONS request confirmed both origins are allowed. During this check the app ports were not listening, so the stack must be started before browser registration can reach the API.
