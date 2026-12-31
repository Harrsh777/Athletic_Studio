from __future__ import annotations

from pathlib import Path
import cv2
import numpy as np

try:
    import onnxruntime as ort  # type: ignore
except ImportError:
    ort = None


class ArcFaceRecognizer:
    """ONNX Runtime ArcFace 512-dim L2-normalized embedding extractor (w600k_r50.onnx)."""

    def __init__(self, model_path: Path):
        self.model_path = model_path
        self.session = None
        self.input_name: str | None = None
        self._load()

    def _load(self) -> None:
        if ort is None or not self.model_path.exists():
            return
        self.session = ort.InferenceSession(str(self.model_path), providers=["CPUExecutionProvider"])
        self.input_name = self.session.get_inputs()[0].name

    @property
    def loaded(self) -> bool:
        return self.session is not None

    def extract(self, aligned_112_bgr: np.ndarray) -> np.ndarray:
        if self.session is None or self.input_name is None:
            raise RuntimeError("ArcFace ONNX model is not loaded")

        rgb = cv2.cvtColor(aligned_112_bgr, cv2.COLOR_BGR2RGB)
        blob = (rgb.astype(np.float32) - 127.5) / 127.5
        blob = blob.transpose(2, 0, 1)[None, ...]
        feat = self.session.run(None, {self.input_name: blob})[0][0].astype(np.float32)
        norm = float(np.linalg.norm(feat)) + 1e-12
        return feat / norm
