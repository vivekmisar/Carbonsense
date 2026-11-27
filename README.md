# Carbonsense

Industrial carbon accounting, compliance benchmarking, anomaly detection, and prioritized decarbonization recommendations from monthly facility operational data.

## Stack

- **Frontend:** React + Vite + Recharts (`frontend/`)
- **API Gateway:** Express (`services/gateway/`, port 5000)
- **Auth Service:** Express + MongoDB + JWT (`services/auth-service/`, port 5001)
- **Data Service:** Express + MongoDB (`services/data-service/`, port 5002)
- **Calculation & ML Engine:** Django + DRF + scikit-learn (`services/calc-service/`, port 8001)

## Getting Started

See [starting.md](./starting.md) for full local setup instructions and [DEMO.md](./DEMO.md) for the walkthrough guide.
