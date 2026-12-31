from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float
    score: float


class QualityResult(BaseModel):
    passed: bool
    score: float = Field(ge=0.0, le=1.0)
    blur_score: float = Field(ge=0.0, le=1.0)
    brightness_score: float = Field(ge=0.0, le=1.0)
    contrast_score: float = Field(ge=0.0, le=1.0)
    face_size_score: float = Field(ge=0.0, le=1.0)
    pose_score: float = Field(ge=0.0, le=1.0)
    issues: list[str] = Field(default_factory=list)


class LivenessResult(BaseModel):
    passed: bool
    score: float = Field(ge=0.0, le=1.0)
    method: str
    signals: dict[str, float] = Field(default_factory=dict)
    issues: list[str] = Field(default_factory=list)


class DetectedFace(BaseModel):
    bbox: BoundingBox
    landmarks: list[list[float]] = Field(default_factory=list)
    quality: QualityResult


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded", "error"]
    engine_mode: Literal["onnx_scrfd_arcface", "opencv_dev_fallback", "unavailable"]
    onnx_runtime_available: bool
    scrfd_loaded: bool
    arcface_loaded: bool
    liveness_model_loaded: bool
    strict_mode: bool
    detector_name: str
    model_name: str
    embedding_dim: int
    warning: Optional[str] = None


class DetectRequest(BaseModel):
    image: str
    detection_threshold: Optional[float] = None
    quality_threshold: Optional[float] = None


class DetectResponse(BaseModel):
    engine_mode: str
    face_count: int
    faces: list[DetectedFace]
    image_width: int
    image_height: int
    warning: Optional[str] = None


class QualityRequest(BaseModel):
    image: str
    quality_threshold: Optional[float] = None


class QualityResponse(BaseModel):
    engine_mode: str
    face_count: int
    quality: Optional[QualityResult] = None
    bbox: Optional[BoundingBox] = None
    warning: Optional[str] = None


class LivenessRequest(BaseModel):
    frames: list[str] = Field(min_length=1, max_length=10)
    liveness_threshold: Optional[float] = None


class LivenessResponse(BaseModel):
    engine_mode: str
    liveness: LivenessResult
    warning: Optional[str] = None


class EnrollExtractRequest(BaseModel):
    images: list[str] = Field(min_length=1, max_length=10)
    quality_threshold: Optional[float] = None
    liveness_threshold: Optional[float] = None
    require_liveness: bool = True


class ExtractedSample(BaseModel):
    index: int
    accepted: bool
    embedding: Optional[list[float]] = None
    quality: Optional[QualityResult] = None
    bbox: Optional[BoundingBox] = None
    reason: Optional[str] = None


class EnrollExtractResponse(BaseModel):
    engine_mode: str
    model_name: str
    embedding_dim: int
    samples: list[ExtractedSample]
    accepted_count: int
    liveness: Optional[LivenessResult] = None
    warning: Optional[str] = None


class CandidateEmbedding(BaseModel):
    staff_id: str
    embedding: list[float]


class IdentifyRequest(BaseModel):
    image: str
    liveness_frames: list[str] = Field(default_factory=list, max_length=10)
    candidates: list[CandidateEmbedding] = Field(default_factory=list)
    match_threshold: Optional[float] = None
    review_threshold: Optional[float] = None
    liveness_threshold: Optional[float] = None
    quality_threshold: Optional[float] = None
    require_liveness: bool = True


class IdentifyResponse(BaseModel):
    engine_mode: str
    model_name: str
    decision: Literal["match", "review_required", "unknown", "spoof_rejected", "low_quality", "no_face", "multiple_faces"]
    staff_id: Optional[str] = None
    confidence: float = 0.0
    best_similarity: float = 0.0
    bbox: Optional[BoundingBox] = None
    face_count: int = 0
    quality: Optional[QualityResult] = None
    liveness: Optional[LivenessResult] = None
    failure_reason: Optional[str] = None
    top_matches: list[dict[str, float | str]] = Field(default_factory=list)
    warning: Optional[str] = None


class VerifyRequest(BaseModel):
    image: str
    reference_embeddings: list[list[float]] = Field(min_length=1)
    match_threshold: Optional[float] = None
    liveness_frames: list[str] = Field(default_factory=list, max_length=10)
    liveness_threshold: Optional[float] = None
    require_liveness: bool = True


class VerifyResponse(BaseModel):
    engine_mode: str
    verified: bool
    confidence: float
    quality: Optional[QualityResult] = None
    liveness: Optional[LivenessResult] = None
    reason: Optional[str] = None
    warning: Optional[str] = None
