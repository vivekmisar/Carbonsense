"""
Evaluation metrics for anomaly detection vs ground-truth anomaly_flag.

precision, recall, F1, ROC-AUC, confusion matrix {tp, fp, tn, fn}.
Computed in-sample and time-split, for both reference and matched c.

No Django imports here.
"""
from __future__ import annotations

import numpy as np
from sklearn.metrics import precision_score, recall_score, f1_score, roc_auc_score


def compute_metrics(
    y_true: np.ndarray, y_pred: np.ndarray, scores: np.ndarray
) -> dict:
    """Compute classification metrics.

    Parameters
    ----------
    y_true : array of 0/1 ground truth (anomaly_flag).
    y_pred : array of 0/1 predictions.
    scores : continuous anomaly scores (higher = more anomalous) for ROC-AUC.
    """
    y_true = np.asarray(y_true, dtype=int)
    y_pred = np.asarray(y_pred, dtype=int)
    scores = np.asarray(scores, dtype=float)

    tp = int(np.sum((y_true == 1) & (y_pred == 1)))
    fp = int(np.sum((y_true == 0) & (y_pred == 1)))
    tn = int(np.sum((y_true == 0) & (y_pred == 0)))
    fn = int(np.sum((y_true == 1) & (y_pred == 0)))

    precision = float(precision_score(y_true, y_pred, zero_division=0))
    recall    = float(recall_score(y_true, y_pred, zero_division=0))
    f1        = float(f1_score(y_true, y_pred, zero_division=0))

    # ROC-AUC needs at least one positive and one negative
    if len(np.unique(y_true)) < 2:
        roc_auc = None
    else:
        roc_auc = float(roc_auc_score(y_true, scores))

    return {
        "precision": round(precision, 4),
        "recall":    round(recall, 4),
        "f1":        round(f1, 4),
        "roc_auc":   round(roc_auc, 4) if roc_auc is not None else None,
        "confusion": {"tp": tp, "fp": fp, "tn": tn, "fn": fn},
    }
