"""
M3 — Anomaly detection (paper Sec. IV-D).

Per industry_id:
  - IsolationForest(n_estimators=100, contamination=c, random_state=42)
    on [E_total, intensity], StandardScaler per industry.
  - Industries with < 12 rows: z-score fallback (|z| > 2 → flagged).
  - predict == -1 → flagged.  score = −score_samples.
  - Severity via z = (E_total − μ) / σ over the industry's full history.

No Django imports here.
"""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

from .config import ANOMALY_MODEL, SEVERITY_THRESHOLDS


def _severity(z: float) -> str:
    az = abs(z)
    if az >= SEVERITY_THRESHOLDS["high"]:
        return "High"
    if az >= SEVERITY_THRESHOLDS["medium"]:
        return "Medium"
    return "Low"


def _detect_single_industry(
    group: pd.DataFrame, contamination: float
) -> pd.DataFrame:
    """Run anomaly detection on one industry's rows."""
    out = group.copy()
    features = group[["e_total", "intensity"]].values

    n_rows = len(group)
    min_rows = ANOMALY_MODEL["min_rows_for_iforest"]

    # --- z-score for severity (always computed) ---
    mu_total  = group["e_total"].mean()
    std_total = group["e_total"].std(ddof=0)
    if std_total == 0:
        std_total = 1.0  # avoid division by zero
    z_values = ((group["e_total"] - mu_total) / std_total).values

    if n_rows < min_rows:
        # z-score fallback
        threshold = ANOMALY_MODEL["zscore_fallback_threshold"]
        flags = (np.abs(z_values) > threshold).astype(int)
        # Use abs(z) as a proxy score (higher = more anomalous)
        scores = np.abs(z_values)
        method = "zscore-fallback"
    else:
        scaler = StandardScaler()
        X = scaler.fit_transform(features)

        clf = IsolationForest(
            n_estimators=ANOMALY_MODEL["n_estimators"],
            contamination=contamination,
            random_state=ANOMALY_MODEL["random_state"],
        )
        clf.fit(X)
        preds = clf.predict(X)         # 1 = normal, -1 = anomaly
        flags = (preds == -1).astype(int)
        scores = -clf.score_samples(X)  # higher = more anomalous
        method = "isolation-forest"

    out["anomaly_flag_pred"] = flags
    out["anomaly_score"]     = scores
    out["anomaly_z"]         = z_values
    out["anomaly_severity"]  = [_severity(z) for z in z_values]
    out["anomaly_method"]    = method

    return out


def detect_anomalies(
    df: pd.DataFrame, contamination: float
) -> pd.DataFrame:
    """Run anomaly detection across all industries.

    *df* must have columns: industry_id, e_total, intensity.
    Returns df with new columns: anomaly_flag_pred, anomaly_score,
    anomaly_z, anomaly_severity, anomaly_method.
    """
    parts = []
    for _industry_id, group in df.groupby("industry_id"):
        parts.append(_detect_single_industry(group, contamination))
    return pd.concat(parts, ignore_index=False).sort_index()


def detect_anomalies_time_split(
    df: pd.DataFrame, contamination: float
) -> pd.DataFrame:
    """Time-split anomaly detection: train on first 2/3 of each industry's
    months, score on the last 1/3.  Returns a DataFrame with only the
    test-set rows (last 1/3), annotated with anomaly columns.

    Used for time-split evaluation.
    """
    test_parts = []

    for _industry_id, group in df.groupby("industry_id"):
        # Sort by month to ensure chronological order
        group = group.sort_values("month")
        n = len(group)
        split = int(n * 2 / 3)
        if split < 2:
            split = max(2, n - 1)  # at least 2 train rows

        train = group.iloc[:split]
        test  = group.iloc[split:]
        if len(test) == 0:
            continue

        features_train = train[["e_total", "intensity"]].values
        features_test  = test[["e_total", "intensity"]].values

        # z-score (severity) over full history
        mu_total  = group["e_total"].mean()
        std_total = group["e_total"].std(ddof=0)
        if std_total == 0:
            std_total = 1.0

        z_test = ((test["e_total"] - mu_total) / std_total).values

        test_out = test.copy()

        if len(train) < ANOMALY_MODEL["min_rows_for_iforest"]:
            threshold = ANOMALY_MODEL["zscore_fallback_threshold"]
            flags = (np.abs(z_test) > threshold).astype(int)
            scores = np.abs(z_test)
            method = "zscore-fallback"
        else:
            scaler = StandardScaler()
            X_train = scaler.fit_transform(features_train)
            X_test  = scaler.transform(features_test)

            clf = IsolationForest(
                n_estimators=ANOMALY_MODEL["n_estimators"],
                contamination=contamination,
                random_state=ANOMALY_MODEL["random_state"],
            )
            clf.fit(X_train)
            preds  = clf.predict(X_test)
            flags  = (preds == -1).astype(int)
            scores = -clf.score_samples(X_test)
            method = "isolation-forest"

        test_out["anomaly_flag_pred"] = flags
        test_out["anomaly_score"]     = scores
        test_out["anomaly_z"]         = z_test
        test_out["anomaly_severity"]  = [_severity(z) for z in z_test]
        test_out["anomaly_method"]    = method
        test_parts.append(test_out)

    if not test_parts:
        return pd.DataFrame()
    return pd.concat(test_parts, ignore_index=False).sort_index()
