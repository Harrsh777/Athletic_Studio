from __future__ import annotations

import base64
import cv2
import numpy as np


def decode_base64_image(data_uri_or_b64: str) -> np.ndarray:
    """Decode a base64 string or data URI into a BGR OpenCV ndarray."""
    if not data_uri_or_b64 or not isinstance(data_uri_or_b64, str):
        raise ValueError("Empty image payload")

    payload = data_uri_or_b64.strip()
    if "," in payload and payload.startswith("data:"):
        payload = payload.split(",", 1)[1]

    try:
        raw = base64.b64decode(payload, validate=False)
    except Exception as exc:
        raise ValueError(f"Invalid base64 image: {exc}") from exc

    if not raw or len(raw) < 64:
        raise ValueError("Image payload is too small or corrupted")

    arr = np.frombuffer(raw, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None or img.size == 0:
        raise ValueError("Failed to decode image bytes")

    return img


# Standard ArcFace 112x112 5-point reference landmarks
ARCFACE_DST_LANDMARKS = np.array(
    [
        [38.2946, 51.6963],
        [73.5318, 51.5014],
        [56.0252, 71.7366],
        [41.5493, 92.3655],
        [70.7299, 92.2041],
    ],
    dtype=np.float32,
)


def align_face_112(image_bgr: np.ndarray, bbox: list[float], landmarks: list[list[float]] | None = None) -> np.ndarray:
    """Align a detected face to 112x112 using 5-point similarity transform when available."""
    if landmarks is not None and len(landmarks) == 5:
        src = np.array(landmarks, dtype=np.float32)
        tform, _ = cv2.estimateAffinePartial2D(src, ARCFACE_DST_LANDMARKS, method=cv2.LMEDS)
        if tform is not None:
            return cv2.warpAffine(image_bgr, tform, (112, 112), borderValue=0)

    # Fallback: square crop around bounding box with 15% margin
    h, w = image_bgr.shape[:2]
    x1, y1, x2, y2 = bbox[:4]
    bw, bh = max(1.0, x2 - x1), max(1.0, y2 - y1)
    side = max(bw, bh) * 1.15
    cx, cy = (x1 + x2) / 2.0, (y1 + y2) / 2.0
    nx1 = max(0, int(round(cx - side / 2.0)))
    ny1 = max(0, int(round(cy - side / 2.0)))
    nx2 = min(w, int(round(cx + side / 2.0)))
    ny2 = min(h, int(round(cy + side / 2.0)))
    crop = image_bgr[ny1:ny2, nx1:nx2]
    if crop.size == 0:
        raise ValueError("Invalid face crop")
    return cv2.resize(crop, (112, 112), interpolation=cv2.INTER_AREA)
