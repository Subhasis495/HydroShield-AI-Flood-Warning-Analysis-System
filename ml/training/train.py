"""
HydroShield AI - Model Training & Evaluation Pipeline
Trains an LSTM sequential flood forecasting model using strict chronological splitting (no lookahead leakage).
Saves model weights, fitted scaler, metrics JSON, and evaluation curves.
"""

import os
import json
import joblib
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, average_precision_score, confusion_matrix, roc_curve
)

import tensorflow as tf
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Input, LSTM, Dense, Dropout
from tensorflow.keras.callbacks import EarlyStopping, ModelCheckpoint

from data_pipeline.feature_engineering import FEATURE_COLUMNS

def create_sequences(X: np.ndarray, y: np.ndarray, seq_len: int = 24):
    """
    Transforms tabular chronological features into sequential windows [N, seq_len, features].
    """
    X_seq, y_seq = [], []
    for i in range(len(X) - seq_len):
        X_seq.append(X[i : i + seq_len])
        y_seq.append(y[i + seq_len])
    return np.array(X_seq, dtype=np.float32), np.array(y_seq, dtype=np.float32)

def train_and_evaluate(
    data_path: str = 'data/processed/hydro_dataset.csv',
    artifacts_dir: str = 'models/artifacts',
    seq_len: int = 24,
    epochs: int = 25,
    batch_size: int = 32
):
    os.makedirs(artifacts_dir, exist_ok=True)
    print(f"[Training] Loading dataset from: {data_path}")
    df = pd.read_csv(data_path)
    df['timestamp'] = pd.to_datetime(df['timestamp'])
    df = df.sort_values('timestamp').reset_index(drop=True)

    X_raw = df[FEATURE_COLUMNS].values
    y_raw = df['flood_label'].values

    # 1. Chronological Splitting (70% Train, 15% Validation, 15% Test)
    n = len(df)
    train_end = int(0.70 * n)
    val_end = int(0.85 * n)

    X_train_raw = X_raw[:train_end]
    y_train_raw = y_raw[:train_end]

    X_val_raw = X_raw[train_end:val_end]
    y_val_raw = y_raw[train_end:val_end]

    X_test_raw = X_raw[val_end:]
    y_test_raw = y_raw[val_end:]

    print(f"Splits -> Train: {len(X_train_raw)}, Val: {len(X_val_raw)}, Test: {len(X_test_raw)}")

    # 2. Scaler Hygiene: Fit ONLY on training split
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train_raw)
    X_val_scaled = scaler.transform(X_val_raw)
    X_test_scaled = scaler.transform(X_test_raw)

    scaler_path = os.path.join(artifacts_dir, 'scaler.joblib')
    joblib.dump(scaler, scaler_path)
    print(f"[Training] Saved fitted scaler to: {scaler_path}")

    # 3. Create Sequential Windows [N, seq_len, num_features]
    X_train_seq, y_train_seq = create_sequences(X_train_scaled, y_train_raw, seq_len)
    X_val_seq, y_val_seq = create_sequences(X_val_scaled, y_val_raw, seq_len)
    X_test_seq, y_test_seq = create_sequences(X_test_scaled, y_test_raw, seq_len)

    print(f"Sequence Tensors -> Train: {X_train_seq.shape}, Val: {X_val_seq.shape}, Test: {X_test_seq.shape}")

    # 4. Handle Class Imbalance via Positive Class Weight
    pos_count = np.sum(y_train_seq == 1)
    neg_count = np.sum(y_train_seq == 0)
    weight_for_1 = (neg_count / pos_count) if pos_count > 0 else 1.0
    class_weight = {0: 1.0, 1: float(weight_for_1)}
    print(f"Class Weight -> 0: 1.0, 1: {weight_for_1:.2f}")

    # 5. Build LSTM Sequential Model
    model = Sequential([
        Input(shape=(seq_len, len(FEATURE_COLUMNS))),
        LSTM(64, return_sequences=True),
        Dropout(0.2),
        LSTM(32, return_sequences=False),
        Dropout(0.2),
        Dense(16, activation='relu'),
        Dense(1, activation='sigmoid')
    ])

    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=0.001),
        loss='binary_crossentropy',
        metrics=['accuracy', tf.keras.metrics.Precision(name='precision'), tf.keras.metrics.Recall(name='recall')]
    )

    # 6. Train Model
    best_model_path = os.path.join(artifacts_dir, 'model.keras')
    callbacks = [
        EarlyStopping(monitor='val_loss', patience=6, restore_best_weights=True),
        ModelCheckpoint(best_model_path, monitor='val_loss', save_best_only=True)
    ]

    history = model.fit(
        X_train_seq, y_train_seq,
        validation_data=(X_val_seq, y_val_seq),
        epochs=epochs,
        batch_size=batch_size,
        class_weight=class_weight,
        callbacks=callbacks,
        verbose=1
    )

    # 7. Comprehensive Evaluation on Unseen Chronological Test Set
    y_test_pred_prob = model.predict(X_test_seq).ravel()
    y_test_pred_binary = (y_test_pred_prob >= 0.50).astype(int)

    acc = float(accuracy_score(y_test_seq, y_test_pred_binary))
    prec = float(precision_score(y_test_seq, y_test_pred_binary, zero_division=0))
    rec = float(recall_score(y_test_seq, y_test_pred_binary, zero_division=0))
    f1 = float(f1_score(y_test_seq, y_test_pred_binary, zero_division=0))
    roc_auc = float(roc_auc_score(y_test_seq, y_test_pred_prob)) if len(np.unique(y_test_seq)) > 1 else 0.0
    pr_auc = float(average_precision_score(y_test_seq, y_test_pred_prob)) if len(np.unique(y_test_seq)) > 1 else 0.0
    cm = confusion_matrix(y_test_seq, y_test_pred_binary).tolist()

    metrics = {
        'model_name': 'HydroShield LSTM Baseline',
        'model_version': 'lstm_baseline_v1.0',
        'evaluation_date_utc': pd.Timestamp.now(tz='UTC').isoformat(),
        'test_set_size': int(len(y_test_seq)),
        'positive_flood_events_in_test': int(np.sum(y_test_seq == 1)),
        'accuracy': round(acc, 4),
        'precision': round(prec, 4),
        'recall': round(rec, 4),
        'f1_score': round(f1, 4),
        'roc_auc': round(roc_auc, 4),
        'pr_auc': round(pr_auc, 4),
        'confusion_matrix': cm
    }

    metrics_path = os.path.join(artifacts_dir, 'metrics.json')
    with open(metrics_path, 'w') as f:
        json.dump(metrics, f, indent=2)

    # 8. Model Configuration Metadata
    config = {
        'model_name': 'lstm_baseline',
        'model_version': 'lstm_baseline_v1.0',
        'sequence_length': seq_len,
        'prediction_horizon_hours': 6,
        'feature_list': FEATURE_COLUMNS,
        'risk_thresholds': {
            'LOW': 0.30,
            'MODERATE': 0.60,
            'HIGH': 0.85,
            'CRITICAL': 1.00
        },
        'training_period': f"{df['timestamp'].iloc[0]} to {df['timestamp'].iloc[train_end]}",
        'test_period': f"{df['timestamp'].iloc[val_end]} to {df['timestamp'].iloc[-1]}"
    }

    config_path = os.path.join(artifacts_dir, 'model_config.json')
    with open(config_path, 'w') as f:
        json.dump(config, f, indent=2)

    # 9. Plot Loss and ROC Curves
    plt.figure(figsize=(10, 4))
    plt.subplot(1, 2, 1)
    plt.plot(history.history['loss'], label='Train Loss')
    plt.plot(history.history['val_loss'], label='Val Loss')
    plt.title('Training and Validation Loss')
    plt.xlabel('Epoch')
    plt.ylabel('Loss')
    plt.legend()

    plt.subplot(1, 2, 2)
    if len(np.unique(y_test_seq)) > 1:
        fpr, tpr, _ = roc_curve(y_test_seq, y_test_pred_prob)
        plt.plot(fpr, tpr, label=f'ROC-AUC = {roc_auc:.3f}')
        plt.plot([0, 1], [0, 1], 'k--', label='Random Chance')
        plt.title('Receiver Operating Characteristic (ROC)')
        plt.xlabel('False Positive Rate')
        plt.ylabel('True Positive Rate')
        plt.legend()
    plt.tight_layout()
    plot_path = os.path.join(artifacts_dir, 'evaluation_curves.png')
    plt.savefig(plot_path)
    plt.close()

    print("\n================ EVALUATION SUMMARY ================")
    print(f"Model: {metrics['model_version']}")
    print(f"Accuracy:  {metrics['accuracy'] * 100:.2f}%")
    print(f"Precision: {metrics['precision'] * 100:.2f}%")
    print(f"Recall:    {metrics['recall'] * 100:.2f}%")
    print(f"F1-Score:  {metrics['f1_score'] * 100:.2f}%")
    print(f"ROC-AUC:   {metrics['roc_auc']:.4f}")
    print(f"PR-AUC:    {metrics['pr_auc']:.4f}")
    print(f"Confusion Matrix: {cm}")
    print(f"Artifacts saved in: {artifacts_dir}")
    print("===================================================\n")

    return metrics

if __name__ == '__main__':
    train_and_evaluate()

