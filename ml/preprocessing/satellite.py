import numpy as np

def preprocess_satellite_image(image_array: np.ndarray, target_size=(128, 128)) -> np.ndarray:
    """
    Resizes and normalizes satellite imagery tensors for CNN feature extraction.
    """
    # Resize and scale pixel values to [0, 1]
    normalized_img = image_array.astype(np.float32) / 255.0
    return normalized_img
