"""
HydroShield AI - shared feature engineering.

SOURCE OF TRUTH: notebooks/02_data_pipeline.ipynb (this file is written by that notebook).
It is imported by BOTH training (notebooks) and serving (serving/predictor.py), so the
features the model sees in production are computed exactly as they were in training.

Causality rule: every feature at time t uses observations with timestamp <= t only.
"""

import numpy as np
import pandas as pd

FEATURE_COLUMNS = [
    "rainfall_1h",
    "rainfall_3h",
    "rainfall_6h",
    "rainfall_12h",
    "rainfall_24h",
    "rainfall_72h",
    "river_level",
    "river_level_change_1h",
    "river_level_change_3h",
    "river_level_change_6h",
    "distance_to_danger",
    "distance_to_warning",
    "temperature",
    "humidity",
]

RAW_COLUMNS = ["timestamp", "river_level", "rainfall", "temperature", "humidity"]

# Longest backward window used by any feature (rainfall_72h).
MAX_LOOKBACK_HOURS = 72


def min_history_hours(seq_len: int) -> int:
    """Hourly rows needed so that `seq_len` consecutive rows have fully-populated features."""
    return int(seq_len) + MAX_LOOKBACK_HOURS - 1


def synchronize_hourly(df: pd.DataFrame, river_fill_limit_hours: int = 3):
    """
    Align irregular observations onto a regular UTC hourly grid.

    Returns (hourly_df, quality) where quality reports how much of the grid was
    missing BEFORE any filling, so callers can decide whether the data is trustworthy.
    """
    if df is None or len(df) == 0:
        return pd.DataFrame(columns=RAW_COLUMNS), {"hours": 0}

    df = df.copy()
    df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True)
    df = df.sort_values("timestamp").drop_duplicates("timestamp", keep="last").set_index("timestamp")
    for col in ("river_level", "rainfall", "temperature", "humidity"):
        if col not in df.columns:
            df[col] = np.nan
        df[col] = pd.to_numeric(df[col], errors="coerce")

    out = pd.DataFrame(
        {
            "river_level": df["river_level"].resample("1h").mean(),
            # min_count=1 keeps "no observation" distinct from "0 mm of rain"
            "rainfall": df["rainfall"].resample("1h").sum(min_count=1),
            "temperature": df["temperature"].resample("1h").mean(),
            "humidity": df["humidity"].resample("1h").mean(),
        }
    )

    quality = {
        "hours": int(len(out)),
        "river_missing_frac": float(out["river_level"].isna().mean()),
        "rain_missing_frac": float(out["rainfall"].isna().mean()),
    }

    # Hydrological persistence: carry the last stage forward a few hours at most.
    out["river_level"] = out["river_level"].ffill(limit=river_fill_limit_hours)
    out["rainfall"] = out["rainfall"].fillna(0.0)
    out["temperature"] = out["temperature"].interpolate(method="time", limit=6)
    out["humidity"] = out["humidity"].interpolate(method="time", limit=6)
    out["temperature"] = out["temperature"].ffill().bfill()
    out["humidity"] = out["humidity"].ffill().bfill()
    out["humidity"] = out["humidity"].clip(0, 100)
    return out.reset_index(), quality


def compute_features(df: pd.DataFrame, warning_level, danger_level) -> pd.DataFrame:
    """
    Compute the 14 model features from an hourly, chronologically sorted frame with columns
    [timestamp, river_level, rainfall, temperature, humidity].

    Rolling windows are strictly backward-looking and REQUIRE a full window (no partial sums),
    so early rows are NaN instead of silently looking different from steady-state rows.
    """
    df = df.sort_values("timestamp").reset_index(drop=True).copy()

    r = df["rainfall"]
    df["rainfall_1h"] = r
    for h in (3, 6, 12, 24, 72):
        df[f"rainfall_{h}h"] = r.rolling(window=h, min_periods=h).sum()

    lvl = df["river_level"]
    for h in (1, 3, 6):
        df[f"river_level_change_{h}h"] = lvl.diff(periods=h)

    df["distance_to_danger"] = (np.nan if danger_level is None else float(danger_level)) - lvl
    df["distance_to_warning"] = (np.nan if warning_level is None else float(warning_level)) - lvl
    return df


def prepare_hourly(df: pd.DataFrame, max_level_jump_per_hour=None):
    """
    Full, causal preparation used identically in training and serving:
      1. drop physically impossible raw values (negative / >300 mm/h rain, negative level)
      2. align to a regular hourly UTC grid (synchronize_hourly)
      3. optionally null out implausible hour-to-hour jumps in river level (backward-looking only)
    Returns (hourly_df, quality).
    """
    df = df.copy()
    if "rainfall" in df.columns:
        r = pd.to_numeric(df["rainfall"], errors="coerce")
        df["rainfall"] = r.where((r >= 0) & (r <= 300))
    if "river_level" in df.columns:
        lv = pd.to_numeric(df["river_level"], errors="coerce")
        df["river_level"] = lv.where(lv >= 0)

    hourly, quality = synchronize_hourly(df)
    if max_level_jump_per_hour is not None and len(hourly):
        jump = hourly["river_level"].diff().abs() > float(max_level_jump_per_hour)
        quality["river_jumps_removed"] = int(jump.sum())
        hourly.loc[jump, "river_level"] = np.nan
        hourly["river_level"] = hourly["river_level"].ffill(limit=3)
    return hourly, quality
