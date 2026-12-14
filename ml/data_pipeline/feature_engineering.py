"""
HydroShield AI - Feature Engineering Pipeline
Computes multi-scale temporal lag features from synchronized telemetry.
Strictly prevents future information leakage by utilizing only antecedent observations (tau <= t).
"""

import pandas as pd
import numpy as np

FEATURE_COLUMNS = [
    'rainfall_1h',
    'rainfall_3h',
    'rainfall_6h',
    'rainfall_12h',
    'rainfall_24h',
    'rainfall_72h',
    'river_level',
    'river_level_change_1h',
    'river_level_change_3h',
    'river_level_change_6h',
    'distance_to_danger',
    'distance_to_warning',
    'temperature',
    'humidity'
]

def compute_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Computes lag and rolling accumulation features strictly on antecedent timestamps.
    
    Args:
        df: Synchronized hourly DataFrame sorted chronologically by timestamp
    
    Returns:
        DataFrame enriched with temporal lag features
    """
    df = df.copy()
    df = df.sort_values('timestamp').reset_index(drop=True)

    # Ensure river_level column matches feature name
    if 'water_level' in df.columns:
        df['river_level'] = df['water_level']
    elif 'river_level' in df.columns:
        df['water_level'] = df['river_level']

    # Rainfall rolling accumulations (strictly backward-looking window)
    df['rainfall_1h'] = df['rainfall']
    df['rainfall_3h'] = df['rainfall'].rolling(window=3, min_periods=1, closed='right').sum()
    df['rainfall_6h'] = df['rainfall'].rolling(window=6, min_periods=1, closed='right').sum()
    df['rainfall_12h'] = df['rainfall'].rolling(window=12, min_periods=1, closed='right').sum()
    df['rainfall_24h'] = df['rainfall'].rolling(window=24, min_periods=1, closed='right').sum()
    df['rainfall_72h'] = df['rainfall'].rolling(window=72, min_periods=1, closed='right').sum()

    # River stage dynamics (backward differences)
    df['river_level_change_1h'] = df['water_level'].diff(periods=1).fillna(0.0)
    df['river_level_change_3h'] = df['water_level'].diff(periods=3).fillna(0.0)
    df['river_level_change_6h'] = df['water_level'].diff(periods=6).fillna(0.0)

    # Buffer to critical danger thresholds
    if 'danger_level' in df.columns:
        df['distance_to_danger'] = df['danger_level'] - df['water_level']
    else:
        df['distance_to_danger'] = 0.0

    if 'warning_level' in df.columns:
        df['distance_to_warning'] = df['warning_level'] - df['water_level']
    else:
        df['distance_to_warning'] = 0.0

    return df

if __name__ == '__main__':
    print(f"[Feature Engineering] Defined {len(FEATURE_COLUMNS)} temporal lag features: {FEATURE_COLUMNS}")
