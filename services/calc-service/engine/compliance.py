"""
M2 — Compliance classification (paper Eq. 4).

Benchmark B = median intensity of the record's SECTOR over the whole dataset.
delta_pct = (I − B) / B.
  > +5%  → "Carbon Positive"  (above benchmark)
  ±5%   → "Carbon Neutral"
  < −5% → "Carbon Negative"  (below benchmark)

No Django imports here.
"""
import pandas as pd

from .config import COMPLIANCE_THRESHOLD_UPPER, COMPLIANCE_THRESHOLD_LOWER


def compute_benchmarks(df: pd.DataFrame) -> dict:
    """Return {sector: {median_intensity, median_renewable}} from the full dataset.

    *df* must already have ``intensity`` and ``renewable_energy_ratio`` columns.
    """
    grouped = df.groupby("sector").agg(
        median_intensity=("intensity", "median"),
        median_renewable=("renewable_energy_ratio", "median"),
    )
    return {
        sector: {
            "median_intensity": round(row["median_intensity"], 4),
            "median_renewable": round(row["median_renewable"], 4),
        }
        for sector, row in grouped.iterrows()
    }


def classify_compliance(df: pd.DataFrame, benchmarks: dict) -> pd.DataFrame:
    """Add benchmark_intensity, delta_pct, compliance_status columns.

    *benchmarks* is the dict returned by :func:`compute_benchmarks`.
    """
    out = df.copy()

    out["benchmark_intensity"] = out["sector"].map(
        {s: v["median_intensity"] for s, v in benchmarks.items()}
    )

    out["delta_pct"] = (
        (out["intensity"] - out["benchmark_intensity"]) / out["benchmark_intensity"]
    )

    conditions = [
        out["delta_pct"] > COMPLIANCE_THRESHOLD_UPPER,
        out["delta_pct"] < COMPLIANCE_THRESHOLD_LOWER,
    ]
    choices = ["Carbon Positive", "Carbon Negative"]
    out["compliance_status"] = pd.Series(
        pd.array(
            pd.Categorical(
                values=["Carbon Neutral"] * len(out),
                categories=["Carbon Positive", "Carbon Neutral", "Carbon Negative"],
            )
        ),
        index=out.index,
    )
    import numpy as np
    out["compliance_status"] = np.select(
        conditions, choices, default="Carbon Neutral"
    )

    return out
