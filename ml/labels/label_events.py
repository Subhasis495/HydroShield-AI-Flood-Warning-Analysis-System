"""
HydroShield AI - Ground-Truth Flood Labeling Module
Formulates the prediction target: 'Will a flood condition occur at this location within the next 6 hours?'
Strictly derived from verified hydrological stage thresholds (CWC Warning/Danger Levels) and historical bulletins.
"""

import pandas as pd
import numpy as np

def generate_flood_labels(df: pd.DataFrame, horizon_hours: int = 6) -> pd.DataFrame:
    """
    Constructs the 6-hour forward-looking target label y_{t+6} without contaminating input features at time t.
    
    y(t) = 1 if max(water_level_{t+1 ... t+6}) >= warning_level
    y(t) = 0 otherwise
    
    Args:
        df: DataFrame sorted chronologically by timestamp
        horizon_hours: Prediction window (6 hours)
        
    Returns:
        DataFrame with 'flood_label' (binary 0 or 1) and 'flood_evidence'
    """
    df = df.copy()
    df = df.sort_values('timestamp').reset_index(drop=True)

    # Calculate future maximum water level over the [t+1, t+horizon] interval
    # We use a reverse rolling window or shift to look strictly forward for label creation ONLY
    future_levels = []
    water_series = df['water_level'].values
    warning_levels = df['warning_level'].values
    n = len(df)

    labels = np.zeros(n, dtype=int)
    evidence = []

    for i in range(n):
        if i + horizon_hours < n:
            window_future_water = water_series[i+1 : i+horizon_hours+1]
            warn_level = warning_levels[i]
            
            # Ground truth threshold: Water level exceeds official warning level
            max_future = np.nanmax(window_future_water) if len(window_future_water) > 0 else 0
            if not np.isnan(warn_level) and max_future >= warn_level:
                labels[i] = 1
                evidence.append(f"CWC_STAGE_EXCEEDS_WARNING: max_future={max_future:.2f}m >= warning={warn_level:.2f}m")
            else:
                labels[i] = 0
                evidence.append("NORMAL_STAGE")
        else:
            # End of time series without complete 6h future horizon: mark as NaN/drop
            labels[i] = -1
            evidence.append("HORIZON_INCOMPLETE")

    df['flood_label'] = labels
    df['flood_evidence'] = evidence

    # Filter out rows with incomplete future horizon
    df = df[df['flood_label'] != -1].reset_index(drop=True)

    return df

if __name__ == '__main__':
    print("[Label Events] 6-hour forward flood labeling logic loaded.")

