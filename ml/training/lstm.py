import tensorflow as tf
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Input, LSTM, Dense, Dropout

def build_lstm_model(input_shape=(24, 5)):
    """
    Builds a Sequential LSTM model for time-series flood risk prediction.
    Compatible with Keras 3.x and TensorFlow 2.16+.
    """
    model = Sequential([
        Input(shape=input_shape),
        LSTM(64, return_sequences=True),
        Dropout(0.2),
        LSTM(32),
        Dense(1)
    ])
    return model
