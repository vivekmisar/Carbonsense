"""
CarbonSense calc-service configuration.

ALL emission factors, tariffs, recommendation rules, model hyper-parameters,
and priority weights live here — the SINGLE source of numeric constants.

IMPORTANT: These are **project-defined implementation values** used for
demonstration and research purposes.  They are NOT audited regulatory factors
and must never be presented as such.
"""

# ---------------------------------------------------------------------------
# M1 — Emission factors (kg CO2e per unit of fuel/energy consumed)
# ---------------------------------------------------------------------------
EMISSION_FACTORS = {
    "electricity": 0.82,   # kg CO2e per kWh (grid, before renewable offset)
    "diesel":      2.68,   # kg CO2e per litre
    "coal":        2420.0, # kg CO2e per tonne
    "lpg":         2.98,   # kg CO2e per kg
}

# ---------------------------------------------------------------------------
# M2 — Compliance thresholds (delta_pct relative to sector median intensity)
# ---------------------------------------------------------------------------
COMPLIANCE_THRESHOLD_UPPER = 0.05   # > +5% → Carbon Positive
COMPLIANCE_THRESHOLD_LOWER = -0.05  # < −5% → Carbon Negative
# Within ±5% → Carbon Neutral

# ---------------------------------------------------------------------------
# M3 — Anomaly-detection model parameters
# ---------------------------------------------------------------------------
ANOMALY_MODEL = {
    "n_estimators":     100,
    "random_state":     42,
    "contamination": {
        "reference": 0.10,          # fixed baseline
        # "matched" is computed at runtime from anomaly_flag prevalence
    },
    "zscore_fallback_threshold": 2.0,   # |z| > 2 for industries with < 12 rows
    "min_rows_for_iforest":      12,
}

# Severity bands (absolute z-score thresholds)
SEVERITY_THRESHOLDS = {
    "high":   2.5,  # |z| >= 2.5
    "medium": 1.5,  # |z| >= 1.5
    # else Low
}

# ---------------------------------------------------------------------------
# M4 — Recommendation rules, tariffs, priority weights
# ---------------------------------------------------------------------------

# Fuel source → list of applicable rules
RECOMMENDATION_RULES = {
    "ELEC_VFD": {
        "source": "electricity",
        "title": "Install variable-frequency drives on motors and compressors",
        "pct": 0.08,
    },
    "ELEC_COMPRESSOR": {
        "source": "electricity",
        "title": "Cut compressor idle time with load/unload control",
        "pct": 0.05,
    },
    "ELEC_PFC_LED": {
        "source": "electricity",
        "title": "Power-factor correction and LED retrofit",
        "pct": 0.03,
    },
    "DSL_DG": {
        "source": "diesel",
        "title": "Optimize DG-set loading and shift load to grid",
        "pct": 0.10,
    },
    "DSL_FLEET": {
        "source": "diesel",
        "title": "Route planning and idling control for fleet",
        "pct": 0.06,
    },
    "COAL_BOILER": {
        "source": "coal",
        "title": "Boiler tune-up and economizer installation",
        "pct": 0.07,
    },
    "COAL_BIOMASS": {
        "source": "coal",
        "title": "Biomass co-firing",
        "pct": 0.10,
    },
    "LPG_BURNER": {
        "source": "lpg",
        "title": "Burner tuning and waste-heat recovery",
        "pct": 0.06,
    },
    "LPG_PNG": {
        "source": "lpg",
        "title": "Switch to piped natural gas",
        "pct": 0.04,
    },
}

# Special rule — only triggered if renewable_energy_ratio < sector_median - 0.10
REN_MIX_RULE = {
    "rule_id":  "REN_MIX",
    "source":   "electricity",
    "title":    "Raise renewable share to the sector median",
    "gap_threshold": 0.10,  # must be at least this much below sector median
}

# Tariffs in INR (assumptions — shown as such in the UI)
TARIFFS_INR = {
    "electricity": 8.0,    # INR per kWh
    "diesel":      92.0,   # INR per litre
    "coal":        7500.0, # INR per tonne  (7.5/kg × 1000)
    "lpg":         95.0,   # INR per kg
}

# Priority = w_co2 * norm(co2_saved) + w_cost * norm(cost_saved)
PRIORITY_WEIGHTS = {
    "co2":  0.6,
    "cost": 0.4,
}

MAX_RECOMMENDATIONS = 3  # top-N by priority per record

# Mapping: source name → CSV column for raw quantity
SOURCE_QUANTITY_COLUMNS = {
    "electricity": "electricity_kwh",   # note: quantity = kWh * (1 - ren)
    "diesel":      "diesel_liters",
    "coal":        "coal_tons",
    "lpg":         "lpg_kg",
}

# Mapping: source name → emission column produced by M1
SOURCE_EMISSION_KEYS = {
    "electricity": "electricity",
    "diesel":      "diesel",
    "coal":        "coal",
    "lpg":         "lpg",
}

# Rules grouped by source for quick lookup
RULES_BY_SOURCE = {}
for _rid, _rule in RECOMMENDATION_RULES.items():
    RULES_BY_SOURCE.setdefault(_rule["source"], []).append(_rid)
