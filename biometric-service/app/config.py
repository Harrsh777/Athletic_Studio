from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent


@dataclass(frozen=True)
class Settings:
    api_key: str
    host: str
    port: int
    models_dir: Path
    scrfd_model_path: Path
    arcface_model_path: Path
    liveness_model_path: Path
    strict_mode: bool
    detection_threshold: float
    match_threshold: float
    review_threshold: float
    liveness_threshold: float
    quality_threshold: float
    allowed_origins: list[str]
    embedding_dim: int = 512
    model_name: str = "arcface-w600k_r50"
    detector_name: str = "scrfd-10g-bnkps"


def _resolve_path(raw: str, fallback: Path) -> Path:
    if not raw:
        return fallback
    p = Path(raw)
    return p if p.is_absolute() else (BASE_DIR / p).resolve()


def load_settings() -> Settings:
    models_dir = _resolve_path(os.getenv("MODELS_DIR", "./models"), BASE_DIR / "models")
    origins_raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
    return Settings(
        api_key=os.getenv("BIOMETRIC_API_KEY", "").strip(),
        host=os.getenv("HOST", "0.0.0.0").strip(),
        port=int(os.getenv("PORT", "8010")),
        models_dir=models_dir,
        scrfd_model_path=_resolve_path(os.getenv("SCRFD_MODEL_PATH", ""), models_dir / "det_10g.onnx"),
        arcface_model_path=_resolve_path(os.getenv("ARCFACE_MODEL_PATH", ""), models_dir / "w600k_r50.onnx"),
        liveness_model_path=_resolve_path(os.getenv("LIVENESS_MODEL_PATH", ""), models_dir / "minifasnet_v2.onnx"),
        strict_mode=os.getenv("BIOMETRIC_STRICT_MODE", "false").lower() in ("1", "true", "yes"),
        detection_threshold=float(os.getenv("DETECTION_THRESHOLD", "0.50")),
        match_threshold=float(os.getenv("MATCH_THRESHOLD", "0.62")),
        review_threshold=float(os.getenv("REVIEW_THRESHOLD", "0.48")),
        liveness_threshold=float(os.getenv("LIVENESS_THRESHOLD", "0.55")),
        quality_threshold=float(os.getenv("QUALITY_THRESHOLD", "0.45")),
        allowed_origins=[o.strip() for o in origins_raw.split(",") if o.strip()],
    )


settings = load_settings()
