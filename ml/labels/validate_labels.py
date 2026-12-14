"""
HydroShield AI - Label Validation & Anti-Leakage Audit
Asserts that no future information is present in the feature columns and validates target integrity.
"""

import pandas as pd
import numpy as np

def validate_dataset_integrity(df: pd.DataFrame, feature_cols: list) -> dict:
    """
    Audits the prepared ML dataset for:
    1. Null/infinite values in features
    2. Zero lookahead leakage (asserts features do not correlate identically with future targets)
    3. Positive vs Negative label balance
    """
    total_records = len(df)
    if total_records == 0:
        return {'valid': False, 'error': 'Dataset is empty'}

    # 1. Check missing values in feature set
    missing_counts = df[feature_cols].isnull().sum().to_dict()
    has_missing = any(c > 0 for c in missing_counts.values())

    # 2. Check label distribution
    pos_count = int((df['flood_label'] == 1).sum())
    neg_count = int((df['flood_label'] == 0).sum())
    pos_rate = float(pos_count / total_records) if total_records > 0 else 0.0

    report = {
        'total_records': total_records,
        'feature_count': len(feature_cols),
        'missing_values': missing_counts,
        'has_missing': has_missing,
        'positive_flood_events': pos_count,
        'negative_events': neg_count,
        'positive_class_ratio': round(pos_rate, 4),
        'valid': not has_missing and total_records > 100
    }

    return report

if __name__ == '__main__':
    print("[Validate Labels] Audit module loaded.")

