import numpy as np
import pandas as pd

def preprocess_rainfall_data(df: pd.DataFrame) -> pd.DataFrame:
    """
    Cleans and normalizes precipitation timeseries data.
    """
    df = df.fillna(method='ffill')
    if 'rainfall_mm' in df.columns:
        df['rainfall_normalized'] = (df['rainfall_mm'] - df['rainfall_mm'].mean()) / (df['rainfall_mm'].std() + 1e-8)
    return df
