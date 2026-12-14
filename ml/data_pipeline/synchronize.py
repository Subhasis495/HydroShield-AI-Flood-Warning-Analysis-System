"""
HydroShield AI - Data Synchronization Pipeline
Normalizes and aligns multi-frequency observational telemetry (rainfall, river level, satellite metadata)
into a unified UTC hourly time-series dataset.
"""

import pandas as pd
import numpy as np
from datetime import datetime, timezone
from typing import Dict, Any, List

def synchronize_time_series(
    river_df: pd.DataFrame,
    weather_df: pd.DataFrame,
    freq: str = '1h'
) -> pd.DataFrame:
    """
    Synchronizes river gauge observations and weather observations onto an hourly UTC grid.
    
    Args:
        river_df: DataFrame with ['timestamp', 'water_level', 'danger_level', 'warning_level', 'location_id']
        weather_df: DataFrame with ['timestamp', 'rainfall', 'temperature', 'humidity', 'location_id']
        freq: Resampling frequency ('1h')
    
    Returns:
        Synchronized DataFrame indexed by UTC timestamp
    """
    if river_df.empty and weather_df.empty:
        return pd.DataFrame()

    # Convert timestamps to UTC datetime
    if not river_df.empty:
        river_df['timestamp'] = pd.to_datetime(river_df['timestamp'], utc=True)
        river_df = river_df.sort_values('timestamp').drop_duplicates(subset=['timestamp', 'location_id'])
    
    if not weather_df.empty:
        weather_df['timestamp'] = pd.to_datetime(weather_df['timestamp'], utc=True)
        weather_df = weather_df.sort_values('timestamp').drop_duplicates(subset=['timestamp', 'location_id'])

    # Merge on timestamp and location_id
    if river_df.empty:
        merged = weather_df.set_index('timestamp')
    elif weather_df.empty:
        merged = river_df.set_index('timestamp')
    else:
        merged = pd.merge(
            river_df,
            weather_df,
            on=['timestamp', 'location_id'],
            how='outer'
        ).sort_values('timestamp').set_index('timestamp')

    # Resample to regular hourly grid
    resampled = merged.resample(freq).agg({
        'location_id': 'last',
        'water_level': 'mean',
        'danger_level': 'last',
        'warning_level': 'last',
        'rainfall': 'sum',
        'temperature': 'mean',
        'humidity': 'mean'
    })

    # Forward fill water levels up to 3 hours (hydrological persistence)
    resampled['water_level'] = resampled['water_level'].ffill(limit=3)
    resampled['danger_level'] = resampled['danger_level'].ffill()
    resampled['warning_level'] = resampled['warning_level'].ffill()
    resampled['location_id'] = resampled['location_id'].ffill().bfill()
    
    # Rainfall is 0 if no rain recorded during the hour
    resampled['rainfall'] = resampled['rainfall'].fillna(0.0)

    # Weather variables linear interpolation
    resampled['temperature'] = resampled['temperature'].interpolate(method='time', limit=4).fillna(25.0)
    resampled['humidity'] = resampled['humidity'].interpolate(method='time', limit=4).fillna(70.0)

    return resampled.reset_index()

if __name__ == '__main__':
    print("[Synchronize] Pipeline module loaded.")

