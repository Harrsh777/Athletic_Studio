from __future__ import annotations

import cv2
import numpy as np

from .config import Settings
from .detector_scrfd import RawDetection, SCRFDDetector
from .image_utils import align_face_112
from .liveness import LivenessDetector
from .quality import evaluate_face_quality
from .recognizer_arcface import ArcFaceRecognizer
from .schemas import BoundingBox, DetectedFace, HealthResponse

try:
    import onnxruntime as _ort  # type: ignore  # noqa: F401
    ONNX_AVAILABLE = True
except ImportError:
    ONNX_AVAILABLE = False


def cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    denom = (float(np.linalg.norm(a)) * float(np.linalg.norm(b))) + 1e-12
    return float(np.dot(a, b) / denom)


class BiometricEngine:
    """
    Coordinates SCRFD detection, ArcFace embedding extraction, quality validation,
    and hybrid liveness detection.
    - In production (`onnx_scrfd_arcface`): uses real SCRFD + ArcFace ONNX models.
    - When models/onnxruntime are missing and `strict_mode=False`: runs in clearly
      labeled `opencv_dev_fallback` mode so the full webapp UI/API/DB flow can be tested.
    """

    def __init__(self, cfg: Settings):
        self.cfg = cfg
        self.scrfd = SCRFDDetector(cfg.scrfd_model_path)
        self.arcface = ArcFaceRecognizer(cfg.arcface_model_path)
        self.liveness = LivenessDetector(cfg.liveness_model_path)
        self._haar = None
        if hasattr(cv2, "CascadeClassifier") and hasattr(cv2, "data"):
            try:
                self._haar = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
            except Exception:
                self._haar = None

    @property
    def onnx_ready(self) -> bool:
        return self.scrfd.loaded and self.arcface.loaded

    @property
    def engine_mode(self) -> str:
        if self.onnx_ready:
            return "onnx_scrfd_arcface"
        if self.cfg.strict_mode:
            return "unavailable"
        return "opencv_dev_fallback"

    @property
    def warning(self) -> str | None:
        if self.onnx_ready:
            return None
        if self.cfg.strict_mode:
            return "SCRFD/ArcFace ONNX models are missing and BIOMETRIC_STRICT_MODE=true."
        return (
            "Running in opencv_dev_fallback mode: install onnxruntime and run "
            "`python download_models.py` for production SCRFD + ArcFace accuracy."
        )

    def health(self) -> HealthResponse:
        mode = self.engine_mode
        status = "ok" if mode == "onnx_scrfd_arcface" else ("error" if mode == "unavailable" else "degraded")
        return HealthResponse(
            status=status,  # type: ignore[arg-type]
            engine_mode=mode,  # type: ignore[arg-type]
            onnx_runtime_available=ONNX_AVAILABLE,
            scrfd_loaded=self.scrfd.loaded,
            arcface_loaded=self.arcface.loaded,
            liveness_model_loaded=self.liveness.model_loaded,
            strict_mode=self.cfg.strict_mode,
            detector_name=self.cfg.detector_name if self.scrfd.loaded else "opencv-haar-fallback",
            model_name=self.cfg.model_name if self.arcface.loaded else "dev-descriptor-512",
            embedding_dim=self.cfg.embedding_dim,
            warning=self.warning,
        )

    def ensure_available(self) -> None:
        if self.engine_mode == "unavailable":
            raise RuntimeError(self.warning or "Biometric AI engine unavailable")

    def detect_raw(self, image_bgr: np.ndarray, threshold: float | None = None) -> list[RawDetection]:
        self.ensure_available()
        det_thresh = threshold if threshold is not None else self.cfg.detection_threshold
        if self.scrfd.loaded:
            return self.scrfd.detect(image_bgr, threshold=det_thresh)

        # Fallback: OpenCV Haar Cascade (if available) or simple skin-tone box for dev/testing
        if self._haar is not None:
            gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
            rects = self._haar.detectMultiScale(gray, scaleFactor=1.15, minNeighbors=5, minSize=(48, 48))
            out: list[RawDetection] = []
            for (x, y, w, h) in rects:
                out.append(RawDetection(bbox=[float(x), float(y), float(x + w), float(y + h), 0.85], landmarks=[]))
            out.sort(key=lambda d: (d.bbox[2] - d.bbox[0]) * (d.bbox[3] - d.bbox[1]), reverse=True)
            return out

        # OpenCV 5.x fallback without Haar XML: YCrCb skin-region heuristic (dev mode ONLY)
        ycrcb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2YCrCb)
        mask = cv2.inRange(ycrcb, np.array([0, 133, 77], dtype=np.uint8), np.array([255, 173, 127], dtype=np.uint8))
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        h_img, w_img = image_bgr.shape[:2]
        min_area = (min(h_img, w_img) * 0.14) ** 2
        candidates: list[RawDetection] = []
        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area < min_area:
                continue
            x, y, w, h = cv2.boundingRect(cnt)
            aspect = w / max(1.0, float(h))
            if 0.55 <= aspect <= 1.35:
                candidates.append(RawDetection(bbox=[float(x), float(y), float(x + w), float(y + h), 0.72], landmarks=[]))
        candidates.sort(key=lambda d: (d.bbox[2] - d.bbox[0]) * (d.bbox[3] - d.bbox[1]), reverse=True)
        return candidates[:1]

    def detect_faces(
        self,
        image_bgr: np.ndarray,
        det_threshold: float | None = None,
        quality_threshold: float | None = None,
    ) -> list[DetectedFace]:
        q_thresh = quality_threshold if quality_threshold is not None else self.cfg.quality_threshold
        raw = self.detect_raw(image_bgr, threshold=det_threshold)
        faces: list[DetectedFace] = []
        for det in raw:
            quality = evaluate_face_quality(image_bgr, det.bbox, det.landmarks, quality_threshold=q_thresh)
            faces.append(
                DetectedFace(
                    bbox=BoundingBox(
                        x1=round(det.bbox[0], 2),
                        y1=round(det.bbox[1], 2),
                        x2=round(det.bbox[2], 2),
                        y2=round(det.bbox[3], 2),
                        score=round(det.bbox[4], 4),
                    ),
                    landmarks=[[round(p[0], 2), round(p[1], 2)] for p in det.landmarks],
                    quality=quality,
                )
            )
        return faces

    def _dev_embedding(self, aligned_112_bgr: np.ndarray) -> np.ndarray:
        """Deterministic 512-d L2-normalized descriptor for dev fallback ONLY (NOT for production)."""
        gray = cv2.cvtColor(aligned_112_bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
        gray = cv2.equalizeHist(gray.astype(np.uint8)).astype(np.float32)
        small = cv2.resize(gray, (16, 16), interpolation=cv2.INTER_AREA).flatten()  # 256
        # Add color histogram + gradient orientation stats -> 256 -> total 512
        hsv = cv2.cvtColor(cv2.resize(aligned_112_bgr, (64, 64)), cv2.COLOR_BGR2HSV)
        hist_h = cv2.calcHist([hsv], [0], None, [64], [0, 180]).flatten()
        hist_s = cv2.calcHist([hsv], [1], None, [64], [0, 256]).flatten()
        gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
        gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
        mag = cv2.resize(np.sqrt(gx * gx + gy * gy), (16, 8), interpolation=cv2.INTER_AREA).flatten()  # 128
        vec = np.concatenate([small, hist_h, hist_s, mag]).astype(np.float32)
        # Standardize & L2-normalize
        vec = vec - float(np.mean(vec))
        norm = float(np.linalg.norm(vec)) + 1e-12
        return vec / norm

    def extract_embedding(self, image_bgr: np.ndarray, det: RawDetection) -> np.ndarray:
        self.ensure_available()
        aligned = align_face_112(image_bgr, det.bbox, det.landmarks)
        if self.arcface.loaded:
            return self.arcface.extract(aligned)
        return self._dev_embedding(aligned)

    def match_candidates(
        self,
        probe: np.ndarray,
        candidates: list[tuple[str, list[float]]],
    ) -> list[tuple[str, float]]:
        """Aggregate best cosine similarity per staff_id across all enrolled samples."""
        best_by_staff: dict[str, float] = {}
        for staff_id, emb_list in candidates:
            if len(emb_list) != probe.shape[0]:
                continue
            cand = np.array(emb_list, dtype=np.float32)
            sim = cosine_similarity(probe, cand)
            prev = best_by_staff.get(staff_id)
            if prev is None or sim > prev:
                best_by_staff[staff_id] = sim
        ranked = sorted(best_by_staff.items(), key=lambda kv: kv[1], reverse=True)
        return ranked
