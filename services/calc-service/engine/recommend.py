"""
M4 — Recommendations (paper Eq. 6, normalised priority).

Trigger: record is flagged anomaly OR compliance == "Carbon Positive".
Candidates = rules for the dominant source + second-largest source + REN_MIX.
Top 3 by priority.

No Django imports here.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from .config import (
    RECOMMENDATION_RULES,
    REN_MIX_RULE,
    TARIFFS_INR,
    PRIORITY_WEIGHTS,
    MAX_RECOMMENDATIONS,
    RULES_BY_SOURCE,
    EMISSION_FACTORS,
)


_SOURCE_KEYS = ["electricity", "diesel", "coal", "lpg"]


def _dominant_sources(row: pd.Series) -> tuple[str, str]:
    """Return (dominant, second) source names based on emission values."""
    emissions = {s: row[f"e_{s}"] for s in _SOURCE_KEYS}
    ranked = sorted(emissions, key=emissions.get, reverse=True)
    return ranked[0], ranked[1]


def _quantity_for_source(row: pd.Series, source: str) -> float:
    """Raw fuel quantity consumed.  For electricity, quantity = kWh * (1 - ren)."""
    if source == "electricity":
        return row["electricity_kwh"] * (1 - row["renewable_energy_ratio"])
    mapping = {
        "diesel": "diesel_liters",
        "coal":   "coal_tons",
        "lpg":    "lpg_kg",
    }
    return row[mapping[source]]


def _build_candidates(
    row: pd.Series, benchmarks: dict
) -> list[dict]:
    """Build candidate recommendation dicts for a single row."""
    dominant, second = _dominant_sources(row)
    row_data = {
        "dominant":  dominant,
        "second":    second,
    }

    # Collect rule IDs from dominant and second source
    rule_ids = []
    for src in (dominant, second):
        rule_ids.extend(RULES_BY_SOURCE.get(src, []))
    # Deduplicate while preserving order
    seen = set()
    unique_rule_ids = []
    for rid in rule_ids:
        if rid not in seen:
            seen.add(rid)
            unique_rule_ids.append(rid)

    candidates = []
    for rid in unique_rule_ids:
        rule = RECOMMENDATION_RULES[rid]
        src = rule["source"]
        pct = rule["pct"]
        source_emission = row[f"e_{src}"]
        quantity = _quantity_for_source(row, src)
        tariff = TARIFFS_INR[src]

        co2_saved  = pct * source_emission
        cost_saved = pct * quantity * tariff

        candidates.append({
            "rule_id":        rid,
            "source":         src,
            "title":          rule["title"],
            "co2_kg_saved":   round(co2_saved, 2),
            "cost_inr_saved": round(cost_saved, 2),
            "confidence":     "assumption-based",
        })

    # REN_MIX — only if renewable_energy_ratio < sector_median - gap_threshold
    sector = row.get("sector", "")
    sector_bench = benchmarks.get(sector, {})
    median_ren = sector_bench.get("median_renewable", None)
    if median_ren is not None:
        gap = REN_MIX_RULE["gap_threshold"]
        current_ren = row["renewable_energy_ratio"]
        if current_ren < median_ren - gap:
            delta_ren = median_ren - current_ren
            kwh = row["electricity_kwh"]
            co2_saved  = delta_ren * kwh * EMISSION_FACTORS["electricity"]
            cost_saved = delta_ren * kwh * 1.0  # as per spec

            candidates.append({
                "rule_id":        REN_MIX_RULE["rule_id"],
                "source":         REN_MIX_RULE["source"],
                "title":          REN_MIX_RULE["title"],
                "co2_kg_saved":   round(co2_saved, 2),
                "cost_inr_saved": round(cost_saved, 2),
                "confidence":     "assumption-based",
            })

    return candidates


def _normalise_and_rank(candidates: list[dict]) -> list[dict]:
    """Min-max normalise co2 and cost savings, compute priority, return top N."""
    if not candidates:
        return []

    co2_vals  = [c["co2_kg_saved"]   for c in candidates]
    cost_vals = [c["cost_inr_saved"] for c in candidates]

    co2_min, co2_max   = min(co2_vals), max(co2_vals)
    cost_min, cost_max = min(cost_vals), max(cost_vals)

    co2_range  = co2_max - co2_min
    cost_range = cost_max - cost_min

    for c in candidates:
        c["co2_norm"]  = ((c["co2_kg_saved"]   - co2_min)  / co2_range)  if co2_range  > 0 else 1.0
        c["cost_norm"] = ((c["cost_inr_saved"] - cost_min) / cost_range) if cost_range > 0 else 1.0
        c["priority"]  = round(
            PRIORITY_WEIGHTS["co2"] * c["co2_norm"]
            + PRIORITY_WEIGHTS["cost"] * c["cost_norm"],
            4,
        )
        c["co2_norm"]  = round(c["co2_norm"], 4)
        c["cost_norm"] = round(c["cost_norm"], 4)

    candidates.sort(key=lambda x: x["priority"], reverse=True)
    return candidates[:MAX_RECOMMENDATIONS]


def recommend_for_row(row: pd.Series, benchmarks: dict) -> list[dict]:
    """Generate ranked recommendations for a single record.

    Only call this for rows where anomaly is flagged OR compliance is
    "Carbon Positive".
    """
    candidates = _build_candidates(row, benchmarks)
    return _normalise_and_rank(candidates)


def compute_dominant_source(row: pd.Series) -> str:
    """Return the name of the largest emission source for this row."""
    return _dominant_sources(row)[0]
