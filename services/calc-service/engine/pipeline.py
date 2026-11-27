"""
Pipeline — orchestrates M1 → M2 → M3 → M4 and evaluation.

Accepts raw CSV-style rows (list of dicts), returns the full analysis
response matching the calc-service API contract.

No Django imports here.
"""
from __future__ import annotations

import math
import numpy as np
import pandas as pd

from .emissions import compute_emissions
from .compliance import compute_benchmarks, classify_compliance
from .anomaly import detect_anomalies, detect_anomalies_time_split
from .evaluation import compute_metrics
from .recommend import recommend_for_row, compute_dominant_source
from .config import ANOMALY_MODEL


def _resolve_contamination(
    mode: str | float, df: pd.DataFrame
) -> float:
    """Convert the contamination parameter to a float.

    "reference" → 0.10
    "matched"   → prevalence of anomaly_flag (default 0.10 if column absent)
    number      → used directly
    """
    if isinstance(mode, (int, float)):
        return float(mode)

    mode_str = str(mode).lower().strip()
    if mode_str == "reference":
        return ANOMALY_MODEL["contamination"]["reference"]

    # matched or default
    if "anomaly_flag" in df.columns:
        prevalence = df["anomaly_flag"].mean()
        if prevalence > 0 and prevalence < 1:
            return float(prevalence)
    return ANOMALY_MODEL["contamination"]["reference"]


def _safe_float(v):
    """Convert numpy/pandas values to JSON-safe Python floats."""
    if v is None:
        return None
    if isinstance(v, (float, np.floating)):
        if math.isnan(v) or math.isinf(v):
            return None
        return round(float(v), 4)
    if isinstance(v, (int, np.integer)):
        return int(v)
    return v


def _row_to_output(row: pd.Series, benchmarks: dict, has_anomaly: bool) -> dict:
    """Format one DataFrame row into the API output shape."""
    dominant = compute_dominant_source(row)

    # Recommendations: only for flagged or Carbon Positive
    recs = []
    should_recommend = False
    if has_anomaly and row.get("anomaly_flag_pred", 0) == 1:
        should_recommend = True
    if row.get("compliance_status") == "Carbon Positive":
        should_recommend = True

    if should_recommend:
        recs = recommend_for_row(row, benchmarks)

    anomaly_block = None
    if has_anomaly:
        anomaly_block = {
            "flag":     int(row["anomaly_flag_pred"]),
            "score":    _safe_float(row["anomaly_score"]),
            "z":        _safe_float(row["anomaly_z"]),
            "severity": row["anomaly_severity"],
            "method":   row["anomaly_method"],
        }

    return {
        "industry_id":        row.get("industry_id", None),
        "month":              row.get("month", None),
        "emissions_kg": {
            "electricity": _safe_float(row["e_electricity"]),
            "diesel":      _safe_float(row["e_diesel"]),
            "coal":        _safe_float(row["e_coal"]),
            "lpg":         _safe_float(row["e_lpg"]),
            "total":       _safe_float(row["e_total"]),
        },
        "intensity":           _safe_float(row["intensity"]),
        "benchmark_intensity": _safe_float(row.get("benchmark_intensity")),
        "delta_pct":           _safe_float(row.get("delta_pct")),
        "compliance_status":   row.get("compliance_status", None),
        "anomaly":             anomaly_block,
        "dominant_source":     dominant,
        "recommendations":     recs,
    }


def _run_eval(
    df: pd.DataFrame,
    contamination_ref: float,
    contamination_matched: float,
) -> dict:
    """Run evaluation for both contamination modes, in-sample and time-split.

    *df* must have anomaly_flag (ground truth) and emission columns.
    """
    y_true = df["anomaly_flag"].values

    results = {}
    for label, c_val in [("reference", contamination_ref), ("matched", contamination_matched)]:
        # In-sample
        df_in = detect_anomalies(df, c_val)
        in_sample = compute_metrics(y_true, df_in["anomaly_flag_pred"].values, df_in["anomaly_score"].values)

        # Time-split
        df_ts = detect_anomalies_time_split(df, c_val)
        if len(df_ts) > 0 and "anomaly_flag" in df_ts.columns:
            ts_true = df_ts["anomaly_flag"].values
            time_split = compute_metrics(ts_true, df_ts["anomaly_flag_pred"].values, df_ts["anomaly_score"].values)
        else:
            time_split = None

        results[label] = {
            "contamination": round(c_val, 4),
            "in_sample":     in_sample,
            "time_split":    time_split,
        }

    return results


def analyze(
    rows: list[dict],
    contamination: str | float = "matched",
    evaluate: bool = False,
) -> dict:
    """Full analysis pipeline.

    Parameters
    ----------
    rows : list of dicts — raw CSV rows with all expected columns.
    contamination : "matched" | "reference" | float.
    evaluate : if True and anomaly_flag column exists, compute metrics.

    Returns the response dict matching the calc-service /v1/analyze contract.
    """
    df = pd.DataFrame(rows)

    # Coerce numeric columns
    numeric_cols = [
        "electricity_kwh", "diesel_liters", "coal_tons", "lpg_kg",
        "production_volume_units", "transport_distance_km",
        "renewable_energy_ratio", "num_employees",
    ]
    for col in numeric_cols:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)
    if "anomaly_flag" in df.columns:
        df["anomaly_flag"] = pd.to_numeric(df["anomaly_flag"], errors="coerce").fillna(0).astype(int)

    # M1 — Emissions
    df = compute_emissions(df)

    # M2 — Compliance
    benchmarks = compute_benchmarks(df)
    df = classify_compliance(df, benchmarks)

    # Resolve contamination
    c_val = _resolve_contamination(contamination, df)

    # M3 — Anomaly detection
    df = detect_anomalies(df, c_val)

    # Dominant source
    df["dominant_source"] = df.apply(compute_dominant_source, axis=1)

    # Build output rows
    output_rows = []
    for _, row in df.iterrows():
        output_rows.append(_row_to_output(row, benchmarks, has_anomaly=True))

    # Evaluation metrics
    metrics = None
    has_ground_truth = "anomaly_flag" in df.columns and evaluate
    if has_ground_truth:
        contamination_ref = ANOMALY_MODEL["contamination"]["reference"]
        contamination_matched = _resolve_contamination("matched", df)
        metrics = _run_eval(df, contamination_ref, contamination_matched)

    return {
        "benchmarks":         benchmarks,
        "contamination_used": round(c_val, 4),
        "rows":               output_rows,
        "metrics":            metrics,
    }


def quick_analyze(record: dict, benchmark: dict) -> dict:
    """Quick single-record analysis without anomaly detection.

    Parameters
    ----------
    record : dict with sector, electricity_kwh, diesel_liters, coal_tons,
             lpg_kg, production_volume_units, renewable_energy_ratio.
    benchmark : dict with median_intensity, median_renewable.
    """
    df = pd.DataFrame([record])

    numeric_cols = [
        "electricity_kwh", "diesel_liters", "coal_tons", "lpg_kg",
        "production_volume_units", "renewable_energy_ratio",
    ]
    for col in numeric_cols:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)

    # M1
    df = compute_emissions(df)

    # M2 — use provided benchmark
    sector = record.get("sector", "unknown")
    benchmarks = {sector: benchmark}
    df = classify_compliance(df, benchmarks)

    row = df.iloc[0]
    return _row_to_output(row, benchmarks, has_anomaly=False)
