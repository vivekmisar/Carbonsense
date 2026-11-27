# CarbonSense: 5-Minute Panel Walkthrough & Evaluation Guide

Demonstration guide for the evaluation panel. Complete end-to-end walkthrough covering industrial carbon accounting, compliance benchmarking, Isolation Forest anomaly detection, and prioritized decarbonization mitigation.

---

## 1. Quick Start Architecture & Local Startup

Run in two terminal windows:

### Terminal 1: Python Calculation & ML Engine
```powershell
# Windows
cd services/calc-service
.\venv\Scripts\python manage.py runserver 127.0.0.1:8001

# macOS / Linux
cd services/calc-service
source venv/bin/activate
python manage.py runserver 127.0.0.1:8001
```

### Terminal 2: Node Microservices + Vite Frontend
From project root (`carbonsense`):
```bash
npm run dev
```
- Gateway: `http://127.0.0.1:5000`
- Auth Service: `http://127.0.0.1:5001`
- Data Service: `http://127.0.0.1:5002`
- Dashboard UI: `http://127.0.0.1:5173`

*(Database: MongoDB Community Server running on `127.0.0.1:27017`)*

---

## 2. 5-Minute Panel Walkthrough Script

| Time | Stage | Action / Navigation | Key Figures to Highlight |
|---|---|---|---|
| **0:00 – 0:45** | **Login & Authentication** | Navigate to `http://localhost:5173/login`<br>Enter `admin@carbonsense.local` / `Admin@123`<br>Click **Sign in to Dashboard** | • JWT Bearer token authentication<br>• Role-based access control (`admin` vs `user`)<br>• Top bar immediately verifies active model status |
| **0:45 – 1:45** | **Overview Dashboard** | Route `/`<br>Point to Run Strip and 5 KPI cards.<br>Toggle Chart 1 (Total vs By Sector).<br>Use Brush to zoom 2023. | • **1,080 records**, **30 facilities**, **6 sectors**, 36 months (2021–2023)<br>• **Total emissions:** `38,05,005 tCO2e`<br>• **Avg Intensity:** `207.14 kg CO2e/unit`<br>• **Anomalies flagged:** `240 records` (22.2%)<br>• **Available savings:** `27,39,818 kg CO2e/mo` & `₹1.14 Cr/month`<br>• **Source mix:** Coal represents `84.8%`, Electricity `13.7%` |
| **1:45 – 2:45** | **Facility Drilldown** | Click **Facilities** in sidebar (`/industries`)<br>Search for `Bharat Cement` or click `IND_CEM_01`<br>Inspect `/industries/IND_CEM_01` | • Facility metadata: `IND_CEM_01`, Cement, Rajasthan, `2,505 employees`<br>• **Chart A:** Total emissions trajectory with custom Recharts dots:<br>  - Filled dots: Isolation Forest predicted anomalies (High `#B4532A`, Med `#C08A1E`, Low `#8A8F94`)<br>  - Outer rings: Ground-truth labeled anomalies<br>• **Chart B:** Fuel stack (Coal dominant)<br>• **Chart C:** Facility intensity tracked vs sector median (`104.11 kg/u`) with shaded $\pm5\%$ Carbon Neutral tolerance band<br>• **Chart D:** Renewable energy adoption trajectory |
| **2:45 – 3:30** | **Decarbonization Action Board** | In the `IND_CEM_01` facility detail, select the flagged month `2023-02`; or open `/recommendations` | • M4 rule engine generates up to 3 candidates for flagged or Carbon Positive periods<br>• For `IND_CEM_01`, `2023-02`, the top rule is `ELEC_VFD`<br>• Dataset-backed estimate: `29,893.80 kg CO2e` and `₹291,646.83` per month, priority `1.00`<br>• Interactive triage: Click **Accepted** or **Done** to demonstrate saved `PATCH /api/recommendations/:rec_id` status |
| **3:30 – 4:15** | **Model Evaluation & Validation** | Click **Model Evaluation** in sidebar (`/model-evaluation`) | • Toggle between **Matched Contamination** (`0.2194`) and **Reference** (`0.10`)<br>• Matched performance: **Precision 82.1%**, **Recall 83.1%**, **F1 0.826**, **ROC-AUC 0.974**<br>• $2 \times 2$ Confusion matrix: 197 True Positives, 43 False Positives, 40 False Negatives, 800 True Negatives<br>• Grouped bars: Compare In-sample vs Out-of-time Time-Split (train first 24 mo, evaluate last 12 mo maintaining ROC-AUC > 0.94) |
| **4:15 – 4:45** | **Interactive Calculator** | Click **Calculator** in sidebar (`/calculator`)<br>Click **Cement** preset -> Click **Evaluate** | • **Zero browser math**: Inputs sent via `POST /api/analysis/quick` to `calc-service`<br>• Demonstrates live M1 calculation, status classification (`Carbon Positive`), and top 3 candidate rules<br>• Full mathematical formula substitution rendered transparently underneath |
| **4:45 – 5:00** | **Methodology Disclosures** | Click **Methodology** in sidebar (`/methodology`) | • Formal equations M1–M4 and constant tariffs<br>• Clear limitations disclosure: project-defined implementation factors, analytical compliance proxy, and strict separation of evaluation labels |

---

## 3. Likely Panel Questions & Short Honest Answers

### Q1: Why microservices instead of a monolithic architecture?
> **Answer:** The project separates the calculation and ML code in Python from MongoDB access and API aggregation in Node.js. The gateway is the frontend's single API entry point and applies JWT checks before forwarding protected requests. This is a maintainability choice for this project; no comparative performance benchmark is claimed.

### Q2: Why does Django have no database models?
> **Answer:** `calc-service` receives JSON inputs and returns calculations over HTTP; operational records and analysis results are stored by `data-service` in MongoDB. The Django app has no application data models, so it does not maintain a second copy of facility records.

### Q3: How are anomalies detected and prioritized?
> **Answer:** Each facility has an independent `IsolationForest(n_estimators=100)` model trained on its standardized operational feature vector `[E_total, intensity]`. Flagged records are scored by negative path length. Historical severity is calculated using longitudinal historical $z$-score ($z = \frac{E - \mu}{\sigma}$):
> - $|z| \ge 2.5$: High Severity (Terracotta `#B4532A`)
> - $1.5 \le |z| < 2.5$: Medium Severity (`#C08A1E`)
> - $|z| < 1.5$: Low Severity (`#8A8F94`)

### Q4: Are the emission factors and benchmarks legally binding?
> **Answer:** No. The factors ($0.82\text{ kg/kWh}$ grid, $2.68\text{ kg/L}$ diesel, $2,420\text{ kg/t}$ coal, $2.98\text{ kg/kg}$ LPG) and tariffs are project-defined implementation values and are not presented as audited regulatory constants. The $\pm5\%$ sector median rule is an analytical benchmarking proxy, not a legal compliance decision.

### Q5: How does the model perform over time on unseen data?
> **Answer:** On this 1,080-row dataset, the matched mode's time-split result is **ROC-AUC 0.942** and **F1 0.803**. The split trains on the first two-thirds of each facility's records and scores the final third. These results describe this dataset and evaluation setup; they do not by themselves establish performance on new facilities or future operational data.

---

## 4. How to Enlarge or Append to the Dataset

CarbonSense is built without hard-coded assumptions regarding 30 facilities or 36 months:

1. **Via the Admin UI**:
   - Navigate to `/data` (accessible to `admin` role).
   - In the **Operational CSV Ingestion** card, select **Append**.
   - Drag and drop a CSV file containing new monthly operational records (matching schema: `industry_id`, `industry_name`, `sector`, `state`, `month`, `electricity_kwh`, `diesel_liters`, `coal_tons`, `lpg_kg`, `production_volume_units`, `transport_distance_km`, `renewable_energy_ratio`, `num_employees`, `anomaly_flag`).
   - Click **Upload & Process CSV**.
   - Under **Execute M1-M4 Analytics Pipeline**, click **Run Full Analysis Pipeline**.

2. **Via Script / CLI**:
   - Append rows to `data/carbon_compliance_india_full.csv`.
   - Run the seeder:
     ```bash
     cd services/data-service
     node seed.js
     ```
   - Trigger re-analysis via curl:
     ```bash
     curl -X POST http://127.0.0.1:5000/api/analysis/run \
       -H "Content-Type: application/json" \
       -H "Authorization: Bearer <TOKEN>" \
       -d '{"contamination":"matched"}'
     ```
