import numpy as np
import pandas as pd

def preprocess_river_data(df: pd.DataFrame) -> pd.DataFrame:
    """
    Processes CWC river level telemetry and calculates stage differences.
    """
    df = df.sort_values(by='timestamp')
    df['water_level_delta'] = df['water_level_meters'].diff().fillna(0)
    return df
