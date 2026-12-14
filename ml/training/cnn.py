import tensorflow as tf
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Input, Conv2D, MaxPooling2D, Flatten, Dense

def build_cnn_extractor(input_shape=(128, 128, 3)):
    """
    Builds a CNN feature extractor for satellite spatial imagery.
    Compatible with Keras 3.x and TensorFlow 2.16+.
    """
    model = Sequential([
        Input(shape=input_shape),
        Conv2D(32, (3, 3), activation='relu'),
        MaxPooling2D((2, 2)),
        Conv2D(64, (3, 3), activation='relu'),
        MaxPooling2D((2, 2)),
        Flatten(),
        Dense(128, activation='relu')
    ])
    return model

if __name__ == '__main__':
    model = build_cnn_extractor()
    model.summary()
    print("\n[CNN Extractor] Successfully built CNN model with input shape:", model.input_shape)
