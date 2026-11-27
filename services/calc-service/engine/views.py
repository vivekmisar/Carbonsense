"""
DRF views for the calc-service API.

GET  /health       — no auth required
GET  /v1/config    — returns all config constants
POST /v1/analyze   — full analysis pipeline
POST /v1/quick     — single-record quick analysis
"""
import math

from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .config import (
    EMISSION_FACTORS,
    COMPLIANCE_THRESHOLD_UPPER,
    COMPLIANCE_THRESHOLD_LOWER,
    ANOMALY_MODEL,
    SEVERITY_THRESHOLDS,
    RECOMMENDATION_RULES,
    REN_MIX_RULE,
    TARIFFS_INR,
    PRIORITY_WEIGHTS,
    MAX_RECOMMENDATIONS,
)
from .pipeline import analyze, quick_analyze


ANALYZE_REQUIRED_FIELDS = (
    "industry_id", "sector", "month", "electricity_kwh", "diesel_liters",
    "coal_tons", "lpg_kg", "production_volume_units", "renewable_energy_ratio",
)
NUMERIC_FIELDS = (
    "electricity_kwh", "diesel_liters", "coal_tons", "lpg_kg",
    "production_volume_units", "renewable_energy_ratio",
    "transport_distance_km", "num_employees",
)


def _validate_record(record, required_fields, label):
    """Return a readable validation error instead of silently treating bad data as zero."""
    if not isinstance(record, dict):
        return f"{label} must be an object"
    missing = [field for field in required_fields if field not in record]
    if missing:
        return f"Missing required fields: {', '.join(missing)}"

    for field in ("industry_id", "sector", "month"):
        if field in required_fields and (not isinstance(record[field], str) or not record[field].strip()):
            return f"{field} must be a non-empty string"

    if "month" in required_fields:
        month = record["month"].strip()
        if len(month) != 7 or month[4] != "-" or not month[:4].isdigit() or not month[5:].isdigit() or not 1 <= int(month[5:]) <= 12:
            return "month must use YYYY-MM format"

    for field in NUMERIC_FIELDS:
        if field not in required_fields and field not in record:
            continue
        if isinstance(record[field], bool):
            return f"{label}.{field} must be a finite number"
        try:
            value = float(record[field])
        except (TypeError, ValueError):
            return f"{label}.{field} must be a finite number"
        if not math.isfinite(value):
            return f"{label}.{field} must be a finite number"
        if field == "production_volume_units" and value <= 0:
            return f"{label}.production_volume_units must be greater than zero"
        if field == "renewable_energy_ratio" and not 0 <= value <= 1:
            return f"{label}.renewable_energy_ratio must be between 0 and 1"
        if field not in ("renewable_energy_ratio",) and value < 0:
            return f"{label}.{field} cannot be negative"

    if "anomaly_flag" in record:
        try:
            label_value = float(record["anomaly_flag"])
        except (TypeError, ValueError):
            return f"{label}.anomaly_flag must be 0 or 1"
        if not math.isfinite(label_value) or label_value not in (0, 1):
            return f"{label}.anomaly_flag must be 0 or 1"
    return None


@api_view(["GET"])
def health(request):
    return Response({"status": "ok", "service": "calc-service"})


@api_view(["GET"])
def config_view(request):
    return Response({
        "emission_factors": EMISSION_FACTORS,
        "compliance_thresholds": {
            "upper": COMPLIANCE_THRESHOLD_UPPER,
            "lower": COMPLIANCE_THRESHOLD_LOWER,
        },
        "anomaly_model": {
            "n_estimators":     ANOMALY_MODEL["n_estimators"],
            "random_state":     ANOMALY_MODEL["random_state"],
            "contamination":    ANOMALY_MODEL["contamination"],
            "min_rows_for_iforest": ANOMALY_MODEL["min_rows_for_iforest"],
            "zscore_fallback_threshold": ANOMALY_MODEL["zscore_fallback_threshold"],
        },
        "severity_thresholds": SEVERITY_THRESHOLDS,
        "recommendation_rules": RECOMMENDATION_RULES,
        "ren_mix_rule": REN_MIX_RULE,
        "tariffs_inr": TARIFFS_INR,
        "priority_weights": PRIORITY_WEIGHTS,
        "max_recommendations": MAX_RECOMMENDATIONS,
    })


@api_view(["POST"])
def analyze_view(request):
    data = request.data

    rows = data.get("rows")
    if not isinstance(rows, list) or not rows:
        return Response(
            {"error": {"code": "INVALID_INPUT", "message": "\"rows\" must be a non-empty array of objects"}},
            status=status.HTTP_400_BAD_REQUEST,
        )

    contamination = data.get("contamination", "matched")
    evaluate = data.get("evaluate", False)

    # Validate contamination
    if isinstance(contamination, bool):
        return Response(
            {"error": {"code": "INVALID_INPUT", "message": "contamination must be \"matched\", \"reference\", or a number"}},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if isinstance(contamination, str):
        if contamination not in ("matched", "reference"):
            return Response(
                {"error": {"code": "INVALID_INPUT", "message": "contamination must be \"matched\", \"reference\", or a number between 0 and 0.5"}},
                status=status.HTTP_400_BAD_REQUEST,
            )
    elif isinstance(contamination, (int, float)):
        if not (0 < contamination <= 0.5):
            return Response(
                {"error": {"code": "INVALID_INPUT", "message": "contamination must be between 0 (exclusive) and 0.5 (inclusive)"}},
                status=status.HTTP_400_BAD_REQUEST,
            )
    else:
        return Response(
            {"error": {"code": "INVALID_INPUT", "message": "contamination must be \"matched\", \"reference\", or a number"}},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not isinstance(evaluate, bool):
        return Response({"error": {"code": "INVALID_INPUT", "message": "evaluate must be a boolean"}}, status=status.HTTP_400_BAD_REQUEST)
    for index, row in enumerate(rows, start=1):
        validation_error = _validate_record(row, ANALYZE_REQUIRED_FIELDS, f"rows[{index - 1}]")
        if validation_error:
            return Response(
                {"error": {"code": "INVALID_INPUT", "message": f"Row {index}: {validation_error}"}},
                status=status.HTTP_400_BAD_REQUEST,
            )

    try:
        result = analyze(rows, contamination=contamination, evaluate=evaluate)
    except Exception as e:
        return Response(
            {"error": {"code": "ANALYSIS_ERROR", "message": str(e)}},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    return Response(result)


@api_view(["POST"])
def quick_view(request):
    data = request.data

    record = data.get("record")
    benchmark = data.get("benchmark")

    if not record or not isinstance(record, dict):
        return Response(
            {"error": {"code": "INVALID_INPUT", "message": "\"record\" must be an object"}},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not benchmark or not isinstance(benchmark, dict):
        return Response(
            {"error": {"code": "INVALID_INPUT", "message": "\"benchmark\" must be an object with median_intensity and median_renewable"}},
            status=status.HTTP_400_BAD_REQUEST,
        )

    required_record = [
        "sector", "electricity_kwh", "diesel_liters", "coal_tons",
        "lpg_kg", "production_volume_units", "renewable_energy_ratio",
    ]
    validation_error = _validate_record(record, required_record, "record")
    if validation_error:
        return Response(
            {"error": {"code": "INVALID_INPUT", "message": validation_error}},
            status=status.HTTP_400_BAD_REQUEST,
        )

    required_bench = ["median_intensity", "median_renewable"]
    missing_b = [c for c in required_bench if c not in benchmark]
    if missing_b:
        return Response(
            {"error": {"code": "INVALID_INPUT", "message": f"Missing benchmark fields: {', '.join(missing_b)}"}},
            status=status.HTTP_400_BAD_REQUEST,
        )

    for field in required_bench:
        if isinstance(benchmark[field], bool):
            return Response(
                {"error": {"code": "INVALID_INPUT", "message": f"{field} must be a finite valid number"}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            value = float(benchmark[field])
        except (TypeError, ValueError):
            value = float("nan")
        if not math.isfinite(value) or (field == "median_intensity" and value <= 0) or (field == "median_renewable" and not 0 <= value <= 1):
            return Response(
                {"error": {"code": "INVALID_INPUT", "message": f"{field} must be a finite valid number"}},
                status=status.HTTP_400_BAD_REQUEST,
            )

    try:
        result = quick_analyze(record, benchmark)
    except Exception as e:
        return Response(
            {"error": {"code": "ANALYSIS_ERROR", "message": str(e)}},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    return Response(result)
