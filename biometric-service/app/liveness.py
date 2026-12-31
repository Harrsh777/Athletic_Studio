from __future__ import annotations

from pathlib import Path
import cv2
import numpy as np

from .schemas import LivenessResult

try:
    import onnxruntime as ort  # type: ignore
except ImportError:
    ort = None


class LivenessDetector:
    """
    Hybrid anti-spoofing detector:
    1) Optional ONNX MiniFASNet / Silent-Face anti-spoofing model when present.
    2) Passive screen/print spoof signals (FFT moire energy, YCrCb chroma richness,
       high-frequency sharpness ratio, glare/specular clipping).
    3) Multi-frame micro-motion consistency (rejects perfectly static frozen photos/screens
       when multiple frames are supplied).
    """

    def __init__(self, model_path: Path | None = None):
        self.model_path = model_path
        self.session = None
        self.input_name: str | None = None
        if model_path and model_path.exists() and ort is not None:
            try:
                self.session = ort.InferenceSession(str(model_path), providers=["CPUExecutionProvider"])
                self.input_name = self.session.get_inputs()[0].name
            except Exception:
                self.session = None

    @property
    def model_loaded(self) -> bool:
        return self.session is not None

    def _onnx_score(self, face_bgr: np.ndarray) -> float | None:
        if self.session is None or self.input_name is None:
            return None
        try:
            resized = cv2.resize(face_bgr, (80, 80))
            blob = resized.astype(np.float32).transpose(2, 0, 1)[None, ...]
            outputs = self.session.run(None, {self.input_name: blob})[0][0]
            # Softmax; assume index 1 is "real" (standard Silent-Face convention)
            exp = np.exp(outputs - np.max(outputs))
            probs = exp / np.sum(exp)
            if len(probs) >= 2:
                return float(probs[1])
            return float(probs[0])
        except Exception:
            return None

    def _passive_signals(self, crop_bgr: np.ndarray) -> dict[str, float]:
        crop = cv2.resize(crop_bgr, (128, 128))
        gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY).astype(np.float32)

        # 1) High-frequency FFT ratio (printed paper / moire screens spike weirdly)
        f = np.fft.fft2(gray)
        fshift = np.fft.fftshift(f)
        mag = np.log1p(np.abs(fshift))
        cy, cx = 64, 64
        yy, xx = np.ogrid[:128, :128]
        r = np.sqrt((yy - cy) ** 2 + (xx - cx) ** 2)
        low_energy = float(np.mean(mag[r < 18])) + 1e-6
        high_energy = float(np.mean(mag[r > 38]))
        hf_ratio = high_energy / low_energy
        # Real skin typically sits in a balanced range
        texture_score = float(np.clip(1.0 - abs(hf_ratio - 0.56) * 1.4, 0.25, 1.0))

        # 2) Color chroma richness in YCrCb (printed photos / washed screens lose variance)
        ycrcb = cv2.cvtColor(crop, cv2.COLOR_BGR2YCrCb)
        cr_std = float(np.std(ycrcb[:, :, 1]))
        cb_std = float(np.std(ycrcb[:, :, 2]))
        chroma_score = float(np.clip((cr_std + cb_std) / 22.0, 0.15, 1.0))

        # 3) Specular glare (phone/tablet glass reflects bright flat patches)
        glare_ratio = float(np.mean(gray > 248))
        glare_score = float(np.clip(1.0 - glare_ratio * 12.0, 0.10, 1.0))

        # 4) Local contrast / Laplacian texture naturalness
        lap_std = float(np.std(cv2.Laplacian(gray.astype(np.uint8), cv2.CV_32F)))
        edge_score = float(np.clip(lap_std / 24.0, 0.15, 1.0))

        return {
            "texture_score": round(texture_score, 4),
            "chroma_score": round(chroma_score, 4),
            "glare_score": round(glare_score, 4),
            "edge_score": round(edge_score, 4),
        }

    def evaluate(
        self,
        frames_bgr: list[np.ndarray],
        bbox: list[float] | None = None,
        threshold: float = 0.55,
    ) -> LivenessResult:
        if not frames_bgr:
            return LivenessResult(passed=False, score=0.0, method="none", issues=["no_frames"])

        primary = frames_bgr[-1]
        h, w = primary.shape[:2]
        if bbox is not None:
            x1, y1, x2, y2 = [int(v) for v in bbox[:4]]
            x1, y1 = max(0, x1), max(0, y1)
            x2, y2 = min(w, x2), min(h, y2)
            crop = primary[y1:y2, x1:x2] if (x2 - x1 > 16 and y2 - y1 > 16) else primary
        else:
            crop = primary

        signals = self._passive_signals(crop)
        passive_score = (
            0.30 * signals["texture_score"]
            + 0.30 * signals["chroma_score"]
            + 0.20 * signals["glare_score"]
            + 0.20 * signals["edge_score"]
        )

        issues: list[str] = []
        if signals["glare_score"] < 0.45:
            issues.append("screen_glare_detected")
        if signals["chroma_score"] < 0.35:
            issues.append("unnatural_color_distribution")

        # Multi-frame motion consistency
        motion_score = None
        if len(frames_bgr) >= 2:
            diffs: list[float] = []
            for i in range(1, len(frames_bgr)):
                a = cv2.cvtColor(cv2.resize(frames_bgr[i - 1], (96, 96)), cv2.COLOR_BGR2GRAY).astype(np.float32)
                b = cv2.cvtColor(cv2.resize(frames_bgr[i], (96, 96)), cv2.COLOR_BGR2GRAY).astype(np.float32)
                diffs.append(float(np.mean(np.abs(a - b))))
            mean_diff = float(np.mean(diffs))
            signals["mean_frame_diff"] = round(mean_diff, 4)
            # Identical frame replay (<0.15) is suspicious; normal human micro-movement is ~0.4–25
            if mean_diff < 0.12:
                motion_score = 0.25
                issues.append("static_image_detected")
            elif mean_diff > 45.0:
                motion_score = 0.55
                issues.append("excessive_motion")
            else:
                motion_score = float(np.clip(0.65 + min(mean_diff, 8.0) * 0.04, 0.65, 1.0))
            signals["motion_score"] = round(motion_score, 4)

        onnx_real = self._onnx_score(crop)
        if onnx_real is not None:
            signals["onnx_real_prob"] = round(onnx_real, 4)
            method = "onnx_minifasnet_hybrid"
            combined = 0.60 * onnx_real + 0.25 * passive_score + (0.15 * motion_score if motion_score is not None else 0.15 * passive_score)
        else:
            method = "passive_multiframe" if motion_score is not None else "passive_single"
            combined = (0.72 * passive_score + 0.28 * motion_score) if motion_score is not None else passive_score

        score = round(float(np.clip(combined, 0.0, 1.0)), 4)
        passed = score >= threshold and "static_image_detected" not in issues
        if not passed and not issues:
            issues.append("liveness_check_failed")

        return LivenessResult(passed=passed, score=score, method=method, signals=signals, issues=issues)
