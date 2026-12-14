"""
HydroShield AI - Dual-Branch Spatio-Temporal CNN-LSTM Architecture
Combines satellite earth observation spatial features (CNN) with hydrological/meteorological
telemetry sequences (LSTM) to forecast 6-hour flood risk.

Architecture:
1. Spatial Branch: Multi-temporal satellite imagery -> TimeDistributed Conv2D & MaxPool -> Flatten -> Dense -> Spatial Vector
2. Temporal Branch: Telemetry sequence [24, F] -> 2-layer stacked LSTM -> Temporal Vector
3. Fusion: Concatenate([Spatial, Temporal]) -> Dense(32, relu) -> Dropout -> Dense(1, sigmoid) -> Flood Probability
"""

import tensorflow as tf
from tensorflow.keras.models import Model
from tensorflow.keras.layers import (
    Input, TimeDistributed, Conv2D, MaxPooling2D, Flatten,
    LSTM, Dense, Dropout, Concatenate
)

def build_dual_branch_cnn_lstm(
    temporal_seq_len: int = 24,
    num_tabular_features: int = 14,
    satellite_seq_len: int = 3,
    image_shape: tuple = (64, 64, 3)
) -> Model:
    """
    Constructs the dual-input CNN-LSTM architecture.
    
    Args:
        temporal_seq_len: Number of antecedent hourly telemetry steps (24 hours)
        num_tabular_features: Number of hydrological & weather lag features (14)
        satellite_seq_len: Number of recent satellite scenes in time window (3)
        image_shape: Spatial dimension of satellite tiles (H, W, Channels)
        
    Returns:
        Compiled Keras Model
    """
    # ================= 1. TEMPORAL TELEMETRY BRANCH (LSTM) =================
    temporal_input = Input(shape=(temporal_seq_len, num_tabular_features), name='temporal_telemetry_input')
    x_temp = LSTM(64, return_sequences=True, name='lstm_temporal_1')(temporal_input)
    x_temp = Dropout(0.2)(x_temp)
    x_temp = LSTM(32, return_sequences=False, name='lstm_temporal_2')(x_temp)
    temporal_vector = Dense(16, activation='relu', name='temporal_feature_dense')(x_temp)

    # ================= 2. SPATIAL SATELLITE BRANCH (CNN) =================
    # Modularized interface: Takes multi-temporal satellite scenes
    spatial_input = Input(shape=(satellite_seq_len, *image_shape), name='spatial_satellite_input')
    x_spat = TimeDistributed(Conv2D(32, (3, 3), activation='relu', padding='same'), name='spatial_conv1')(spatial_input)
    x_spat = TimeDistributed(MaxPooling2D((2, 2)), name='spatial_pool1')(x_spat)
    x_spat = TimeDistributed(Conv2D(64, (3, 3), activation='relu', padding='same'), name='spatial_conv2')(x_spat)
    x_spat = TimeDistributed(MaxPooling2D((2, 2)), name='spatial_pool2')(x_spat)
    x_spat = TimeDistributed(Flatten(), name='spatial_flatten')(x_spat)
    x_spat = LSTM(32, return_sequences=False, name='spatial_sequence_lstm')(x_spat)
    spatial_vector = Dense(16, activation='relu', name='spatial_feature_dense')(x_spat)

    # ================= 3. MULTI-MODAL FUSION LAYER =================
    merged = Concatenate(name='multimodal_fusion')([temporal_vector, spatial_vector])
    x_fused = Dense(32, activation='relu', name='fused_dense_1')(merged)
    x_fused = Dropout(0.3, name='fused_dropout')(x_fused)
    x_fused = Dense(16, activation='relu', name='fused_dense_2')(x_fused)

    # Final flood probability output in [0, 1]
    flood_prob_output = Dense(1, activation='sigmoid', name='flood_probability')(x_fused)

    model = Model(
        inputs=[temporal_input, spatial_input],
        outputs=flood_prob_output,
        name='HydroShield_DualBranch_CNN_LSTM'
    )

    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=0.001),
        loss='binary_crossentropy',
        metrics=['accuracy', tf.keras.metrics.Precision(name='precision'), tf.keras.metrics.Recall(name='recall')]
    )

    return model

if __name__ == '__main__':
    model = build_dual_branch_cnn_lstm()
    model.summary()
    print("\n[CNN-LSTM] Dual-branch spatio-temporal architecture successfully compiled.")
