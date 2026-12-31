from __future__ import annotations

import base64
import cv2
import numpy as np
from fastapi.testclient import TestClient

from app.main import app
from app.quality import evaluate_face_quality
from app.liveness import LivenessDetector
from app.engine import cosine_similarity

client = TestClient(app)


def _blank_b64(w: int = 320, h: int = 240, color: tuple[int, int, int] = (128, 128, 128)) -> str:
    img = np.full((h, w, 3), color, dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", img)
    assert ok
    return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("ascii")


def test_health_endpoint():
    r = client.get("/health")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] in ("ok", "degraded", "error")
    assert data["embedding_dim"] == 512


def test_detect_blank_image_returns_zero_faces():
    r = client.post("/v1/detect", json={"image": _blank_b64()})
    assert r.status_code == 200
    data = r.json()
    assert data["face_count"] == 0
    assert data["faces"] == []


def test_identify_blank_image_returns_no_face():
    r = client.post("/v1/identify", json={"image": _blank_b64(), "candidates": []})
    assert r.status_code == 200
    data = r.json()
    assert data["decision"] == "no_face"


def test_invalid_base64_returns_400():
    r = client.post("/v1/detect", json={"image": "not-valid"})
    assert r.status_code == 400


def test_quality_rejects_tiny_face():
    img = np.full((200, 200, 3), 120, dtype=np.uint8)
    q = evaluate_face_quality(img, [10, 10, 20, 20])
    assert not q.passed
    assert "face_too_small" in q.issues


def test_liveness_detects_static_identical_frames():
    frame = np.random.randint(80, 180, (160, 160, 3), dtype=np.uint8)
    det = LivenessDetector(model_path=None)
    res = det.evaluate([frame.copy(), frame.copy()], threshold=0.55)
    assert not res.passed
    assert "static_image_detected" in res.issues


def test_cosine_similarity():
    a = np.array([1.0, 0.0, 0.0], dtype=np.float32)
    b = np.array([1.0, 0.0, 0.0], dtype=np.float32)
    c = np.array([0.0, 1.0, 0.0], dtype=np.float32)
    assert abs(cosine_similarity(a, b) - 1.0) < 1e-6
    assert abs(cosine_similarity(a, c)) < 1e-6
