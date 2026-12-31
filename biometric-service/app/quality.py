from __future__ import annotations

import math
import cv2
import numpy as np

from .schemas import QualityResult


def evaluate_face_quality(
    image_bgr: np.ndarray,
    bbox: list[float],
    landmarks: list[list[float]] | None = None,
    quality_threshold: float = 0.45,
) -> QualityResult:
    """Validate sharpness/blur, brightness, contrast, face size, boundary margin, and head roll."""
    h, w = image_bgr.shape[:2]
    x1, y1, x2, y2 = [float(v) for v in bbox[:4]]
    ix1, iy1 = max(0, int(x1)), max(0, int(y1))
    ix2, iy2 = min(w, int(x2)), min(h, int(y2))

    issues: list[str] = []
    if ix2 - ix1 < 20 or iy2 - iy1 < 20:
        return QualityResult(
            passed=False,
            score=0.0,
            blur_score=0.0,
            brightness_score=0.0,
            contrast_score=0.0,
            face_size_score=0.0,
            pose_score=0.0,
            issues=["face_too_small"],
        )

    crop = image_bgr[iy1:iy2, ix1:ix2]
    gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)

    # 1) Blur / sharpness via Laplacian variance
    lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    blur_score = float(np.clip(lap_var / 140.0, 0.0, 1.0))
    if blur_score < 0.30:
        issues.append("image_blurry")

    # 2) Brightness
    mean_lum = float(np.mean(gray))
    if mean_lum < 55:
        brightness_score = float(np.clip(mean_lum / 55.0, 0.0, 1.0)) * 0.7
        issues.append("too_dark")
    elif mean_lum > 215:
        brightness_score = float(np.clip((255.0 - mean_lum) / 40.0, 0.0, 1.0)) * 0.7
        issues.append("overexposed")
    else:
        # Peak around 128
        brightness_score = float(np.clip(1.0 - abs(mean_lum - 128.0) / 128.0, 0.55, 1.0))

    # 3) Contrast
    std_lum = float(np.std(gray))
    contrast_score = float(np.clip(std_lum / 55.0, 0.0, 1.0))
    if contrast_score < 0.35:
        issues.append("low_contrast")

    # 4) Face size relative to image
    face_w = x2 - x1
    face_h = y2 - y1
    min_dim = min(w, h)
    size_ratio = min(face_w, face_h) / max(1.0, float(min_dim))
    if size_ratio < 0.14:
        face_size_score = float(np.clip(size_ratio / 0.14, 0.0, 1.0)) * 0.65
        issues.append("move_closer")
    elif size_ratio > 0.90:
        face_size_score = 0.7
        issues.append("move_back")
    else:
        face_size_score = float(np.clip(0.75 + (size_ratio - 0.14) * 0.6, 0.75, 1.0))

    # 5) Margin check
    margin_ratio = 0.015
    if x1 < w * margin_ratio or y1 < h * margin_ratio or x2 > w * (1 - margin_ratio) or y2 > h * (1 - margin_ratio):
        issues.append("face_clipped")

    # 6) Pose / eye roll check
    pose_score = 0.85
    if landmarks and len(landmarks) >= 2:
        lx, ly = landmarks[0]
        rx, ry = landmarks[1]
        angle = abs(math.degrees(math.atan2(ry - ly, max(1e-3, rx - lx))))
        if angle > 28.0:
            pose_score = 0.3
            issues.append("head_tilted")
        else:
            pose_score = float(np.clip(1.0 - (angle / 45.0), 0.5, 1.0))

    overall = (
        0.30 * blur_score
        + 0.20 * brightness_score
        + 0.15 * contrast_score
        + 0.20 * face_size_score
        + 0.15 * pose_score
    )
    score = round(float(np.clip(overall, 0.0, 1.0)), 4)
    blocking_issues = {"face_too_small", "image_blurry", "too_dark", "overexposed"}
    passed = score >= quality_threshold and not any(i in blocking_issues for i in issues)

    return QualityResult(
        passed=passed,
        score=score,
        blur_score=round(blur_score, 4),
        brightness_score=round(brightness_score, 4),
        contrast_score=round(contrast_score, 4),
        face_size_score=round(face_size_score, 4),
        pose_score=round(pose_score, 4),
        issues=issues,
    )
