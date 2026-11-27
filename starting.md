# How to run CarbonSense locally

## Quick start (fresh setup, 2 terminals)

Prerequisites: Python 3.10+, Node.js 18+, npm, and MongoDB running on `127.0.0.1:27017`. Start MongoDB using the platform instructions below before launching the services. Run these commands from the `carbonsense` project root.

### One-time install

#### Windows (PowerShell)
```powershell
npm install
npm install --prefix services/gateway
npm install --prefix services/auth-service
npm install --prefix services/data-service
npm install --prefix frontend
if (!(Test-Path services/gateway/.env)) { Copy-Item services/gateway/.env.example services/gateway/.env }
if (!(Test-Path services/auth-service/.env)) { Copy-Item services/auth-service/.env.example services/auth-service/.env }
if (!(Test-Path services/data-service/.env)) { Copy-Item services/data-service/.env.example services/data-service/.env }
if (!(Test-Path services/calc-service/.env)) { Copy-Item services/calc-service/.env.example services/calc-service/.env }
if (!(Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
python -m venv services/calc-service/venv
services/calc-service/venv/Scripts/python.exe -m pip install -r services/calc-service/requirements.txt
```

#### macOS / Linux
```bash
npm install
npm install --prefix services/gateway
npm install --prefix services/auth-service
npm install --prefix services/data-service
npm install --prefix frontend
test -f services/gateway/.env || cp services/gateway/.env.example services/gateway/.env
test -f services/auth-service/.env || cp services/auth-service/.env.example services/auth-service/.env
test -f services/data-service/.env || cp services/data-service/.env.example services/data-service/.env
test -f services/calc-service/.env || cp services/calc-service/.env.example services/calc-service/.env
test -f frontend/.env || cp frontend/.env.example frontend/.env
python3 -m venv services/calc-service/venv
services/calc-service/venv/bin/python -m pip install -r services/calc-service/requirements.txt
```

The included `.env.example` values are for local development. If you change `INTERNAL_API_KEY`, set the same value in gateway, data-service, and calc-service; set the same `JWT_SECRET` in gateway and auth-service. The source CSV is already at `data/carbon_compliance_india_full.csv`. On first start, data-service seeds an empty database and runs analysis after the calc-service is available.

### Terminal 1: Python Calc Engine (:8001)
```powershell
# Windows PowerShell, from project root
services/calc-service/venv/Scripts/python.exe services/calc-service/manage.py runserver 127.0.0.1:8001
```
```bash
# macOS / Linux, from project root
services/calc-service/venv/bin/python services/calc-service/manage.py runserver 127.0.0.1:8001
```

### Terminal 2: Node Services + Frontend Dashboard (:5173)
From the project root (`carbonsense`), start the gateway, auth-service, data-service, and frontend together:
```bash
npm run dev
```

Open **`http://localhost:5173`** and sign in with the development admin credentials:
- **Email:** `admin@carbonsense.local`
- **Password:** `Admin@123`

To run the automated end-to-end smoke check against the live services:
```bash
npm run test:smoke
```

---

## Prerequisites
- **Python**: 3.10+ (tested on Python 3.13)
- **Node.js**: 18+
- **MongoDB**: Community Server (running on 127.0.0.1:27017)

---

## MongoDB

MongoDB Community Server runs locally on `127.0.0.1:27017`. Alternatively, a MongoDB Atlas cloud cluster can be used.

### Start MongoDB Locally

#### Windows (PowerShell)
```powershell
# If installed as a Windows Service (default):
Start-Service MongoDB

# Or run manually via mongod:
mongod --dbpath "C:\data\db"
```

#### macOS / Linux
```bash
# macOS (Homebrew)
brew services start mongodb/brew/mongodb-community

# Linux (systemd)
sudo systemctl start mongod
```

### MongoDB Atlas Setup (Cloud Alternative)
If you prefer MongoDB Atlas instead of a local instance:
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Under **Network Access**, add `0.0.0.0/0` (or your current IP).
3. Under **Database Access**, create a user with read/write privileges.
4. Copy your connection string and set `MONGO_URI` in `.env`:
   - For `auth-service`: `mongodb+srv://<user>:<password>@cluster0.mongodb.net/carbonsense_auth?retryWrites=true&w=majority`
   - For `data-service`: `mongodb+srv://<user>:<password>@cluster0.mongodb.net/carbonsense_data?retryWrites=true&w=majority`

---

## Gateway (port 5000)

API Gateway with rate limiting, helmet security, JWT verification, admin authorization, and proxy forwarding.

### Environment variables (`services/gateway/.env`)
```bash
PORT=5000
JWT_SECRET=dev-jwt-secret-change-me
INTERNAL_API_KEY=dev-internal-key-change-me
AUTH_URL=http://localhost:5001
DATA_URL=http://localhost:5002
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
```

### Setup & Run

#### Windows (PowerShell)
```powershell
cd services/gateway
npm install
Copy-Item .env.example .env  # edit if needed
npm start
# or watch mode: npm run dev
```

#### macOS / Linux
```bash
cd services/gateway
npm install
cp .env.example .env  # edit if needed
npm start
# or watch mode: npm run dev
```

### Run Tests
```bash
npm test
```

### Curl Examples via Gateway (:5000)

#### 1. Aggregated health check (public)
```bash
curl -X GET http://127.0.0.1:5000/api/health
```

#### 2. Register user (public)
```bash
curl -X POST http://127.0.0.1:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Sample User","email":"user@example.com","password":"Password@123"}'
```

#### 3. Login user (public)
```bash
curl -X POST http://127.0.0.1:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"Password@123"}'
```

#### 4. Login admin (public)
```bash
curl -X POST http://127.0.0.1:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@carbonsense.local","password":"Admin@123"}'
```

#### 5. Get current profile (`/me`) with Bearer token
```bash
curl -X GET http://127.0.0.1:5000/api/auth/me \
  -H "Authorization: Bearer <TOKEN>"
```

#### 6. Protected route without token (returns 401)
```bash
curl -X GET http://127.0.0.1:5000/api/auth/me
# Response: {"error":{"code":"UNAUTHORIZED","message":"Missing or malformed Authorization header"}}
```

#### 7. User role on admin route (returns 403)
```bash
curl -X POST http://127.0.0.1:5000/api/data/upload \
  -H "Authorization: Bearer <USER_TOKEN>"
# Response: {"error":{"code":"FORBIDDEN","message":"Admin access required"}}
```

#### 8. Admin role on admin route (passes)
```bash
curl -X POST http://127.0.0.1:5000/api/data/upload \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
# Passes admin gate and forwards x-user-id, x-user-role, and x-internal-key to DATA_URL
```

---

## Auth Service (port 5001)

Authentication and user credential service backed by MongoDB (`carbonsense_auth`). Automatically seeds default admin on startup.

### Environment variables (`services/auth-service/.env`)
```bash
PORT=5001
MONGO_URI=mongodb://127.0.0.1:27017/carbonsense_auth
JWT_SECRET=dev-jwt-secret-change-me
JWT_EXPIRES=2h
```

### Setup & Run

#### Windows (PowerShell)
```powershell
cd services/auth-service
npm install
Copy-Item .env.example .env  # edit if needed
npm start
# or watch mode: npm run dev
```

#### macOS / Linux
```bash
cd services/auth-service
npm install
cp .env.example .env  # edit if needed
npm start
# or watch mode: npm run dev
```

### Run Tests
```bash
npm test
```

---

## Data Service (port 5002)

Data orchestrator microservice backed by MongoDB (`carbonsense_data`). Manages dataset records, triggers batch ML pipelines against `calc-service`, and provides chart-ready analytical aggregations.

### Environment variables (`services/data-service/.env`)
```bash
PORT=5002
MONGO_URI=mongodb://127.0.0.1:27017/carbonsense_data
CALC_URL=http://localhost:8001
INTERNAL_API_KEY=dev-internal-key-change-me
CSV_PATH=../../data/carbon_compliance_india_full.csv
```

### Setup & Run

#### Windows (PowerShell)
```powershell
cd services/data-service
npm install
Copy-Item .env.example .env  # edit if needed
npm start
# or watch mode: npm run dev
```

#### macOS / Linux
```bash
cd services/data-service
npm install
cp .env.example .env  # edit if needed
npm start
# or watch mode: npm run dev
```

### Database Seeding (`npm run seed`)
Reads `data/carbon_compliance_india_full.csv`, validates columns, upserts into the `records` collection (1,080 rows), and triggers the initial analysis pipeline against `calc-service`:
```bash
cd services/data-service
npm run seed
```
*(Note: If `records` is empty on startup, `data-service` automatically runs the seeder).*

### Run Tests
```bash
cd services/data-service
npm test
```

### Curl Examples (Direct with `x-internal-key` on :5002, or via Gateway on :5000 with Bearer token)

#### 1. Dataset metadata
```bash
curl -X GET http://127.0.0.1:5002/data/meta \
  -H "x-internal-key: dev-internal-key-change-me"
```

#### 2. Analytical summary
```bash
curl -X GET "http://127.0.0.1:5002/analysis/summary?sector=Cement" \
  -H "x-internal-key: dev-internal-key-change-me"
```

#### 3. Monthly trends (by source or sector)
```bash
curl -X GET "http://127.0.0.1:5002/analysis/trends?group_by=source" \
  -H "x-internal-key: dev-internal-key-change-me"
```

#### 4. Industry profile & history
```bash
curl -X GET http://127.0.0.1:5002/analysis/industry/IND_CEM_01 \
  -H "x-internal-key: dev-internal-key-change-me"
```

#### 5. Sector compliance benchmarks
```bash
curl -X GET http://127.0.0.1:5002/analysis/compliance \
  -H "x-internal-key: dev-internal-key-change-me"
```

#### 6. Anomaly list
```bash
curl -X GET "http://127.0.0.1:5002/analysis/anomalies?flagged_only=true" \
  -H "x-internal-key: dev-internal-key-change-me"
```

#### 7. Quick single-record analysis
```bash
curl -X POST http://127.0.0.1:5002/analysis/quick \
  -H "Content-Type: application/json" \
  -H "x-internal-key: dev-internal-key-change-me" \
  -d '{"record":{"sector":"Cement","electricity_kwh":500000,"diesel_liters":10000,"coal_tons":2000,"lpg_kg":0,"production_volume_units":50000,"renewable_energy_ratio":0.05}}'
```

#### 8. Recommendations & status updates
```bash
# List recommendations
curl -X GET "http://127.0.0.1:5002/recommendations?limit=10" \
  -H "x-internal-key: dev-internal-key-change-me"

# Patch status
curl -X PATCH "http://127.0.0.1:5002/recommendations/IND_CEM_01%7C2021-01%7CCOAL_BIOMASS" \
  -H "Content-Type: application/json" \
  -H "x-internal-key: dev-internal-key-change-me" \
  -H "x-user-id: admin-001" \
  -d '{"status":"accepted"}'
```

---

## Calc Service — Django (port 8001)

Stateless calculation & ML engine. No database models.

### Environment variables (`services/calc-service/.env`)
```bash
INTERNAL_API_KEY=dev-internal-key-change-me
DJANGO_SECRET_KEY=dev-django-secret-change-me
```

### Setup & Run

#### Windows (PowerShell)
```powershell
cd services/calc-service
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env  # edit if needed
python manage.py runserver 127.0.0.1:8001
```

#### macOS / Linux
```bash
cd services/calc-service
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # edit if needed
python manage.py runserver 127.0.0.1:8001
```

### Run Tests
```powershell
# Windows
.\venv\Scripts\python manage.py test engine
# or: .\venv\Scripts\python engine\tests.py

# macOS / Linux
python manage.py test engine
# or: python engine/tests.py
```

### Curl Examples

#### 1. Health check (public, no key required)
```bash
curl -X GET http://127.0.0.1:8001/health
```
Response:
```json
{"status":"ok","service":"calc-service"}
```

#### 2. Get configuration constants
```bash
curl -X GET http://127.0.0.1:8001/v1/config \
  -H "x-internal-key: dev-internal-key-change-me"
```

#### 3. Quick analyze (single record, without anomaly detection)
```bash
curl -X POST http://127.0.0.1:8001/v1/quick \
  -H "Content-Type: application/json" \
  -H "x-internal-key: dev-internal-key-change-me" \
  -d '{
    "record": {
      "sector": "Cement",
      "electricity_kwh": 500000,
      "diesel_liters": 10000,
      "coal_tons": 2000,
      "lpg_kg": 0,
      "production_volume_units": 50000,
      "renewable_energy_ratio": 0.05
    },
    "benchmark": {
      "median_intensity": 100.0,
      "median_renewable": 0.15
    }
  }'
```

#### 4. Full dataset analysis (multi-industry batch)
```bash
curl -X POST http://127.0.0.1:8001/v1/analyze \
  -H "Content-Type: application/json" \
  -H "x-internal-key: dev-internal-key-change-me" \
  -d '{
    "rows": [
      {
        "industry_id": "IND_CEM_01",
        "industry_name": "Bharat Cement Ltd",
        "sector": "Cement",
        "state": "Rajasthan",
        "month": "2021-01",
        "electricity_kwh": 2428773,
        "diesel_liters": 13302,
        "coal_tons": 2217,
        "lpg_kg": 0,
        "production_volume_units": 55428,
        "transport_distance_km": 320,
        "renewable_energy_ratio": 0.05,
        "num_employees": 2505,
        "anomaly_flag": 1
      }
    ],
    "contamination": "matched",
    "evaluate": true
  }'
```

---

## Frontend — Vite React (port 5173)

Industrial analytical dashboard built with Vite + React (plain JavaScript `.jsx`, no TypeScript, no Tailwind, no UI kit). Uses IBM Plex Sans & Mono typography, light paper-like aesthetic (#F6F5F1), and custom CSS tokens.

### Environment variables (`frontend/.env`)
```bash
VITE_API_URL=http://localhost:5000/api
VITE_USE_MOCK=false
```
*(Set `VITE_USE_MOCK=true` to test the frontend offline with self-contained contract-compliant mock data).*

### Setup & Run

#### Windows (PowerShell)
```powershell
cd frontend
npm install
Copy-Item .env.example .env  # edit if needed
npm run dev
```

#### macOS / Linux
```bash
cd frontend
npm install
cp .env.example .env  # edit if needed
npm run dev
```

### Build for Production
```bash
cd frontend
npm run build
npm run preview  # test production build locally
```

---

## Running everything together

Root `package.json` runs gateway, auth-service, data-service, and frontend concurrently:

### Terminal 1: Python Calc Engine
```powershell
# Windows
cd services/calc-service
.\venv\Scripts\python manage.py runserver 127.0.0.1:8001

# macOS / Linux
cd services/calc-service
source venv/bin/activate
python manage.py runserver 127.0.0.1:8001
```

### Terminal 2: Node Services + Frontend
From project root (`carbonsense`):
```bash
npm run dev
```
*(Runs gateway :5000, auth :5001, data :5002, and frontend :5173 simultaneously with colored prefix logs).*

---

## Default credentials
- **Admin Email**: `admin@carbonsense.local`
- **Admin Password**: `Admin@123`
- **Role**: `admin` (seeded automatically on auth-service startup if missing)

---

## Troubleshooting

1. **MongoDB Connection Failed (`ECONNREFUSED 127.0.0.1:27017`)**:
   - Ensure MongoDB Community Server service is running: `Start-Service MongoDB` (Windows) or `brew services start mongodb-community` (macOS).
2. **Missing Gateway Internal Key (401 on data/analysis)**:
   - Ensure `INTERNAL_API_KEY` in `services/gateway/.env` matches `INTERNAL_API_KEY` in `services/data-service/.env` and `services/calc-service/.env`.
3. **Calc Service Connection Refused (502 `CALC_SERVICE_UNAVAILABLE`)**:
   - Verify that Django is running in Terminal 1 on port 8001: `curl http://127.0.0.1:8001/health`.
4. **Vite Frontend Offline Mock Testing**:
   - To develop or test the frontend without running the backend services, set `VITE_USE_MOCK=true` in `frontend/.env`.
