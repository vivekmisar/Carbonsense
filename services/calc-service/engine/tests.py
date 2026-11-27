"""
Tests for CarbonSense calc-service engine modules.

Run with:  python -m pytest engine/tests.py -v
      or:  python manage.py test engine
"""
import os
import sys
import math
import json
from pathlib import Path
import sys
import os

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "carbonsense_calc.settings")

import django
django.setup()

import numpy as np
import pandas as pd

from django.test import SimpleTestCase
from rest_framework.test import APIClient

# ---------------------------------------------------------------------------
# Unit-level imports (pure Python — no Django dependency in the modules)
# ---------------------------------------------------------------------------
from engine.config import EMISSION_FACTORS, ANOMALY_MODEL
from engine.emissions import compute_emissions
from engine.compliance import compute_benchmarks, classify_compliance
from engine.anomaly import detect_anomalies
from engine.evaluation import compute_metrics
from engine.recommend import recommend_for_row, compute_dominant_source
from engine.pipeline import analyze, quick_analyze


# ===== M1 Tests =====

def test_m1_hand_computed():
    """1000 kWh, ren 0.2  →  E_elec = 1000 * (1-0.2) * 0.82 = 656 kg."""
    df = pd.DataFrame([{
        "electricity_kwh": 1000,
        "diesel_liters": 0,
        "coal_tons": 0,
        "lpg_kg": 0,
        "production_volume_units": 100,
        "renewable_energy_ratio": 0.2,
    }])
    result = compute_emissions(df)
    assert math.isclose(result.iloc[0]["e_electricity"], 656.0, rel_tol=1e-9), \
        f"Expected 656.0, got {result.iloc[0]['e_electricity']}"
    assert math.isclose(result.iloc[0]["e_total"], 656.0, rel_tol=1e-9)
    assert math.isclose(result.iloc[0]["intensity"], 6.56, rel_tol=1e-9)
    print("  [OK] M1 hand-computed: 1000 kWh, ren=0.2 -> 656 kg CO2e, intensity=6.56")


def test_m1_all_sources():
    """Test all four emission sources together."""
    df = pd.DataFrame([{
        "electricity_kwh": 1000,
        "diesel_liters": 100,
        "coal_tons": 1,
        "lpg_kg": 50,
        "production_volume_units": 200,
        "renewable_energy_ratio": 0.0,
    }])
    result = compute_emissions(df)
    expected_elec   = 1000 * 1.0 * 0.82       # 820
    expected_diesel = 100 * 2.68               # 268
    expected_coal   = 1 * 2420                 # 2420
    expected_lpg    = 50 * 2.98                # 149
    expected_total  = 820 + 268 + 2420 + 149   # 3657
    assert math.isclose(result.iloc[0]["e_electricity"], expected_elec, rel_tol=1e-9)
    assert math.isclose(result.iloc[0]["e_diesel"], expected_diesel, rel_tol=1e-9)
    assert math.isclose(result.iloc[0]["e_coal"], expected_coal, rel_tol=1e-9)
    assert math.isclose(result.iloc[0]["e_lpg"], expected_lpg, rel_tol=1e-9)
    assert math.isclose(result.iloc[0]["e_total"], expected_total, rel_tol=1e-9)
    print(f"  [OK] M1 all sources: total = {expected_total} kg CO2e")


# ===== M2 Tests =====

def test_m2_band_edges():
    """Test compliance classification at the +/-5% boundary edges."""
    # Create records with known intensities relative to a benchmark
    records = [
        {"sector": "TestSector", "intensity": 100.0},  # exactly median
        {"sector": "TestSector", "intensity": 105.01},  # just above +5%
        {"sector": "TestSector", "intensity": 94.99},   # just below -5%
        {"sector": "TestSector", "intensity": 104.0},   # within band
    ]
    df = pd.DataFrame(records)
    benchmarks = {"TestSector": {"median_intensity": 100.0, "median_renewable": 0.1}}
    result = classify_compliance(df, benchmarks)

    assert result.iloc[0]["compliance_status"] == "Carbon Neutral"    # delta=0%
    assert result.iloc[1]["compliance_status"] == "Carbon Positive"   # delta=+5.01%
    assert result.iloc[2]["compliance_status"] == "Carbon Negative"   # delta=-5.01%
    assert result.iloc[3]["compliance_status"] == "Carbon Neutral"    # delta=+4%
    print("  [OK] M2 band edges: Positive/Neutral/Negative correctly classified")


# ===== End-to-end on real CSV =====

def test_full_csv_analysis():
    """Run the full pipeline on carbon_compliance_india_full.csv."""
    csv_path = Path(__file__).resolve().parent.parent.parent.parent / "data" / "carbon_compliance_india_full.csv"
    if not csv_path.exists():
        print(f"  [!] CSV not found at {csv_path}, skipping end-to-end test")
        return

    df = pd.read_csv(csv_path)
    rows = df.to_dict(orient="records")
    print(f"\n  Row count: {len(rows)}")

    result = analyze(rows, contamination="matched", evaluate=True)

    print(f"  Contamination used: {result['contamination_used']}")

    # Benchmarks per sector
    print("\n  Benchmarks per sector:")
    for sector, vals in sorted(result["benchmarks"].items()):
        print(f"    {sector}: median_intensity={vals['median_intensity']}, median_renewable={vals['median_renewable']}")

    # Flagged count
    flagged = sum(1 for r in result["rows"] if r["anomaly"] and r["anomaly"]["flag"] == 1)
    print(f"\n  Anomalies flagged: {flagged} / {len(result['rows'])}")

    # Compliance distribution
    statuses = {}
    for r in result["rows"]:
        s = r["compliance_status"]
        statuses[s] = statuses.get(s, 0) + 1
    print(f"  Compliance distribution: {statuses}")

    # Metrics
    if result["metrics"]:
        for mode in ("matched", "reference"):
            m = result["metrics"].get(mode, {})
            if m:
                print(f"\n  {mode.upper()} contamination = {m['contamination']}:")
                ism = m.get("in_sample", {})
                print(f"    In-sample:  P={ism.get('precision')} R={ism.get('recall')} F1={ism.get('f1')} AUC={ism.get('roc_auc')}")
                print(f"                Confusion: {ism.get('confusion')}")
                tsm = m.get("time_split", {})
                if tsm:
                    print(f"    Time-split: P={tsm.get('precision')} R={tsm.get('recall')} F1={tsm.get('f1')} AUC={tsm.get('roc_auc')}")
                    print(f"                Confusion: {tsm.get('confusion')}")

    # Sanity checks
    assert len(result["rows"]) == len(rows), "Row count mismatch"
    assert result["benchmarks"], "No benchmarks computed"
    assert result["metrics"] is not None, "No metrics computed"
    print("\n  [OK] Full CSV end-to-end analysis passed")


def test_quick_analyze():
    """Test the /v1/quick endpoint logic."""
    record = {
        "sector": "Cement",
        "electricity_kwh": 500000,
        "diesel_liters": 10000,
        "coal_tons": 2000,
        "lpg_kg": 0,
        "production_volume_units": 50000,
        "renewable_energy_ratio": 0.05,
    }
    benchmark = {
        "median_intensity": 100.0,
        "median_renewable": 0.15,
    }
    result = quick_analyze(record, benchmark)
    assert result["anomaly"] is None, "Quick analyze should not have anomaly"
    assert result["emissions_kg"]["total"] is not None
    print(f"  [OK] Quick analyze: status={result['compliance_status']}, total={result['emissions_kg']['total']}")


class EngineTestCase(SimpleTestCase):
    def test_m1_hand_computed(self):
        test_m1_hand_computed()

    def test_m1_all_sources(self):
        test_m1_all_sources()

    def test_m2_band_edges(self):
        test_m2_band_edges()

    def test_quick_analyze(self):
        test_quick_analyze()

    def test_full_csv_analysis(self):
        test_full_csv_analysis()

    def test_api_endpoints(self):
        client = APIClient()

        # 1. Health - no header required
        res = client.get("/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json().get("status"), "ok")

        # 2. Config - without header should fail with 401
        res = client.get("/v1/config")
        self.assertEqual(res.status_code, 401)

        # 3. Config - with header should succeed
        res = client.get("/v1/config", HTTP_X_INTERNAL_KEY="dev-internal-key-change-me")
        self.assertEqual(res.status_code, 200)
        self.assertIn("emission_factors", res.json())

        # 4. Quick analyze via API
        quick_payload = {
            "record": {
                "sector": "Cement",
                "electricity_kwh": 500000,
                "diesel_liters": 10000,
                "coal_tons": 2000,
                "lpg_kg": 0,
                "production_volume_units": 50000,
                "renewable_energy_ratio": 0.05,
            },
            "benchmark": {
                "median_intensity": 100.0,
                "median_renewable": 0.15,
            }
        }
        res = client.post("/v1/quick", quick_payload, format="json", HTTP_X_INTERNAL_KEY="dev-internal-key-change-me")
        self.assertEqual(res.status_code, 200)
        self.assertIsNone(res.json().get("anomaly"))
        self.assertIn("compliance_status", res.json())


# ===== Runner =====

if __name__ == "__main__":
    print("\n=== CarbonSense calc-service tests ===\n")
    test_m1_hand_computed()
    test_m1_all_sources()
    test_m2_band_edges()
    test_quick_analyze()
    test_full_csv_analysis()
    print("\n=== All tests passed ===\n")

