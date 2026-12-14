# Machine Learning Methodology & Zero-Leakage Policy

## 1. Problem Formulation

Flood prediction in HydroShield AI is framed as a sequential binary classification task over a 6-hour horizon:
$$\text{Target } y_{t+6} \in \{0, 1\}$$

Where $y_{t+6} = 1$ indicates that the river stage will reach or breach the designated **Warning Level** ($W \ge W_{\text{warning}}$) within $t \to t+6\text{h}$:
$$y_{t+6} = 1 \iff \max_{k \in \{1, 2, 3, 4, 5, 6\}} W_{t+k} \ge W_{\text{warning}}$$

---

## 2. Shared Training-Serving Feature Pipeline (`serving/features.py`)

Both training notebooks (`notebooks/02_data_pipeline.ipynb`, `03_train_lstm_baselines.ipynb`) and live FastAPI inference (`serving/predictor.py`) import the exact same `serving/features.py` module to eliminate training-serving skew:

- **14 Engineered Features:**
  - Rainfall accumulations: `rainfall_1h`, `rainfall_3h`, `rainfall_6h`, `rainfall_12h`, `rainfall_24h`, `rainfall_72h`
  - River stage dynamics: `river_level`, `river_level_change_1h`, `river_level_change_3h`, `river_level_change_6h`
  - Threshold proximity: `distance_to_danger`, `distance_to_warning`
  - Atmospheric: `temperature`, `humidity`
- **Minimum History Requirement:** `min_history_hours(24) = 95` hourly rows (72h lookback + 24h sequence window).

---

## 3. Preventing Lookahead Data Leakage

1. **Chronological Partitioning (`split_manifest.json`):**
   - **Training Split:** 2016–2021
   - **Validation Split:** 2022 (with 6-hour embargo)
   - **Test Split:** 2023 (with 6-hour embargo)
   - Random shuffling is strictly prohibited.
2. **Strict Antecedent Rolling Windows:** Every feature at time $t$ uses observations with timestamp $\le t$ only (`min_periods=h` for rolling sums so partial windows are never silently treated as full windows).
3. **Scaler & Calibrator Hygiene:** `StandardScaler` (`scaler.joblib`) is fitted strictly on the Training split, and `IsotonicRegression` probability calibration (`calibrator.joblib`) is fitted on the Validation split.

---

## 4. Model Architecture & Notebooks

- **Notebooks (`ml/notebooks/`):**
  - `01_data_acquisition.ipynb` — Raw hydrological & meteorological data collection (`data/raw/hourly_raw.csv`).
  - `02_data_pipeline.ipynb` — Synchronization, feature engineering, and chronological split (`data/processed/hydro_dataset.csv`).
  - `03_train_lstm_baselines.ipynb` — Trains `lstm_model.keras` (`[B, 24, 14]`), fits `scaler.joblib` & `calibrator.joblib`, and compares against Persistence, Logistic Regression, and Random Forest baselines (`model_comparison.csv`).
  - `04_cnn_lstm_dual_branch.ipynb` — Dual-branch CNN-LSTM spatial-temporal prototype.
  - `05_inference_and_tests.ipynb` — End-to-end serving and calibration verification.
- **Serving (`ml/serving/`):** Loads `lstm_model.keras`, `scaler.joblib`, `calibrator.joblib`, and `model_config.json` once at FastAPI startup (`uvicorn serving.app:app --port 8000`).
