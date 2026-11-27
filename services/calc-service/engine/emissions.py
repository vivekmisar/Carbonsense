"""
M1 — Emission calculation (paper Eq. 1-3, LPG unit fixed).

All functions operate on pandas DataFrames / Series for vectorised speed.
No Django imports here.
"""
import pandas as pd

from .config import EMISSION_FACTORS


def compute_emissions(df: pd.DataFrame) -> pd.DataFrame:
    """Add per-source and total emission columns to *df* (in-place copy).

    Expects columns: electricity_kwh, diesel_liters, coal_tons, lpg_kg,
    production_volume_units, renewable_energy_ratio.

    Returns a new DataFrame with added columns:
        e_electricity, e_diesel, e_coal, e_lpg, e_total, intensity
    """
    out = df.copy()

    out["e_electricity"] = (
        out["electricity_kwh"]
        * (1 - out["renewable_energy_ratio"])
        * EMISSION_FACTORS["electricity"]
    )
    out["e_diesel"] = out["diesel_liters"] * EMISSION_FACTORS["diesel"]
    out["e_coal"]   = out["coal_tons"]     * EMISSION_FACTORS["coal"]
    out["e_lpg"]    = out["lpg_kg"]        * EMISSION_FACTORS["lpg"]

    out["e_total"] = (
        out["e_electricity"] + out["e_diesel"] + out["e_coal"] + out["e_lpg"]
    )

    # Intensity: kg CO2e per production unit
    out["intensity"] = out["e_total"] / out["production_volume_units"]

    return out
