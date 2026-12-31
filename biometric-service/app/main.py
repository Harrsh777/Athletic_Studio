from __future__ import annotations

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .engine import BiometricEngine
from .image_utils import decode_base64_image
from .quality import evaluate_face_quality
from .schemas import (
    BoundingBox,
    DetectRequest,
    DetectResponse,
    EnrollExtractRequest,
    EnrollExtractResponse,
    ExtractedSample,
    HealthResponse,
    IdentifyRequest,
    IdentifyResponse,
    LivenessRequest,
    LivenessResponse,
    QualityRequest,
    QualityResponse,
    VerifyRequest,
    VerifyResponse,
)

app = FastAPI(
    title="Zexovo Biometric Attendance AI Service",
    version="1.0.0",
    description="SCRFD face detection, ArcFace 512-d embeddings, quality validation & liveness detection via ONNX Runtime.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins or ["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-Biometric-Key", "Authorization"],
)

engine = BiometricEngine(settings)


def verify_api_key(x_biometric_key: str | None = Header(default=None, alias="X-Biometric-Key")) -> None:
    if not settings.api_key:
        return
    if not x_biometric_key or x_biometric_key.strip() != settings.api_key:
        raise HTTPException(status_code=401, detail="Invalid or missing X-Biometric-Key")


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return engine.health()


@app.post("/v1/detect", response_model=DetectResponse, dependencies=[Depends(verify_api_key)])
def detect(req: DetectRequest) -> DetectResponse:
    try:
        img = decode_base64_image(req.image)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    faces = engine.detect_faces(img, det_threshold=req.detection_threshold, quality_threshold=req.quality_threshold)
    h, w = img.shape[:2]
    return DetectResponse(
        engine_mode=engine.engine_mode,
        face_count=len(faces),
        faces=faces,
        image_width=w,
        image_height=h,
        warning=engine.warning,
    )


@app.post("/v1/quality", response_model=QualityResponse, dependencies=[Depends(verify_api_key)])
def quality(req: QualityRequest) -> QualityResponse:
    try:
        img = decode_base64_image(req.image)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    q_thresh = req.quality_threshold if req.quality_threshold is not None else settings.quality_threshold
    faces = engine.detect_faces(img, quality_threshold=q_thresh)
    if not faces:
        return QualityResponse(engine_mode=engine.engine_mode, face_count=0, warning=engine.warning)
    primary = faces[0]
    return QualityResponse(
        engine_mode=engine.engine_mode,
        face_count=len(faces),
        quality=primary.quality,
        bbox=primary.bbox,
        warning=engine.warning,
    )


@app.post("/v1/liveness", response_model=LivenessResponse, dependencies=[Depends(verify_api_key)])
def liveness(req: LivenessRequest) -> LivenessResponse:
    try:
        frames = [decode_base64_image(f) for f in req.frames]
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    thresh = req.liveness_threshold if req.liveness_threshold is not None else settings.liveness_threshold
    raw = engine.detect_raw(frames[-1])
    bbox = raw[0].bbox if raw else None
    result = engine.liveness.evaluate(frames, bbox=bbox, threshold=thresh)
    return LivenessResponse(engine_mode=engine.engine_mode, liveness=result, warning=engine.warning)


@app.post("/v1/enroll/extract", response_model=EnrollExtractResponse, dependencies=[Depends(verify_api_key)])
def enroll_extract(req: EnrollExtractRequest) -> EnrollExtractResponse:
    q_thresh = req.quality_threshold if req.quality_threshold is not None else settings.quality_threshold
    l_thresh = req.liveness_threshold if req.liveness_threshold is not None else settings.liveness_threshold

    decoded_frames = []
    samples: list[ExtractedSample] = []

    for idx, b64 in enumerate(req.images):
        try:
            img = decode_base64_image(b64)
            decoded_frames.append(img)
        except ValueError as exc:
            samples.append(ExtractedSample(index=idx, accepted=False, reason=f"invalid_image: {exc}"))
            continue

        raw = engine.detect_raw(img)
        if len(raw) == 0:
            samples.append(ExtractedSample(index=idx, accepted=False, reason="no_face_detected"))
            continue
        if len(raw) > 1:
            samples.append(ExtractedSample(index=idx, accepted=False, reason="multiple_faces_detected"))
            continue

        det = raw[0]
        q = evaluate_face_quality(img, det.bbox, det.landmarks, quality_threshold=q_thresh)
        bbox_obj = BoundingBox(
            x1=round(det.bbox[0], 2),
            y1=round(det.bbox[1], 2),
            x2=round(det.bbox[2], 2),
            y2=round(det.bbox[3], 2),
            score=round(det.bbox[4], 4),
        )
        if not q.passed:
            samples.append(
                ExtractedSample(
                    index=idx,
                    accepted=False,
                    quality=q,
                    bbox=bbox_obj,
                    reason="low_quality: " + (", ".join(q.issues) or f"score {q.score:.2f} < {q_thresh:.2f}"),
                )
            )
            continue

        try:
            emb = engine.extract_embedding(img, det)
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

        samples.append(
            ExtractedSample(
                index=idx,
                accepted=True,
                embedding=[round(float(v), 6) for v in emb.tolist()],
                quality=q,
                bbox=bbox_obj,
            )
        )

    liveness_res = None
    if req.require_liveness and decoded_frames:
        primary_bbox = None
        for s in samples:
            if s.bbox:
                primary_bbox = [s.bbox.x1, s.bbox.y1, s.bbox.x2, s.bbox.y2]
                break
        liveness_res = engine.liveness.evaluate(decoded_frames, bbox=primary_bbox, threshold=l_thresh)

    accepted_count = sum(1 for s in samples if s.accepted)
    return EnrollExtractResponse(
        engine_mode=engine.engine_mode,
        model_name=settings.model_name if engine.arcface.loaded else "dev-descriptor-512",
        embedding_dim=settings.embedding_dim,
        samples=samples,
        accepted_count=accepted_count,
        liveness=liveness_res,
        warning=engine.warning,
    )


@app.post("/v1/identify", response_model=IdentifyResponse, dependencies=[Depends(verify_api_key)])
def identify(req: IdentifyRequest) -> IdentifyResponse:
    try:
        img = decode_base64_image(req.image)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    match_thresh = req.match_threshold if req.match_threshold is not None else settings.match_threshold
    review_thresh = req.review_threshold if req.review_threshold is not None else settings.review_threshold
    l_thresh = req.liveness_threshold if req.liveness_threshold is not None else settings.liveness_threshold
    q_thresh = req.quality_threshold if req.quality_threshold is not None else settings.quality_threshold
    model_name = settings.model_name if engine.arcface.loaded else "dev-descriptor-512"

    try:
        raw = engine.detect_raw(img)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    if len(raw) == 0:
        return IdentifyResponse(
            engine_mode=engine.engine_mode,
            model_name=model_name,
            decision="no_face",
            face_count=0,
            failure_reason="No face detected in frame",
            warning=engine.warning,
        )

    if len(raw) > 1:
        return IdentifyResponse(
            engine_mode=engine.engine_mode,
            model_name=model_name,
            decision="multiple_faces",
            face_count=len(raw),
            failure_reason="Multiple faces detected; only one person should be in frame",
            warning=engine.warning,
        )

    det = raw[0]
    bbox_obj = BoundingBox(
        x1=round(det.bbox[0], 2),
        y1=round(det.bbox[1], 2),
        x2=round(det.bbox[2], 2),
        y2=round(det.bbox[3], 2),
        score=round(det.bbox[4], 4),
    )

    # 1) Quality gate
    q = evaluate_face_quality(img, det.bbox, det.landmarks, quality_threshold=q_thresh)
    if not q.passed:
        return IdentifyResponse(
            engine_mode=engine.engine_mode,
            model_name=model_name,
            decision="low_quality",
            face_count=1,
            bbox=bbox_obj,
            quality=q,
            failure_reason="Image quality too low: " + (", ".join(q.issues) or f"score {q.score:.2f}"),
            warning=engine.warning,
        )

    # 2) Liveness gate
    liveness_res = None
    if req.require_liveness:
        frames = []
        for f in req.liveness_frames:
            try:
                frames.append(decode_base64_image(f))
            except ValueError:
                continue
        frames.append(img)
        liveness_res = engine.liveness.evaluate(frames, bbox=det.bbox, threshold=l_thresh)
        if not liveness_res.passed:
            return IdentifyResponse(
                engine_mode=engine.engine_mode,
                model_name=model_name,
                decision="spoof_rejected",
                face_count=1,
                bbox=bbox_obj,
                quality=q,
                liveness=liveness_res,
                failure_reason="Liveness check failed: " + (", ".join(liveness_res.issues) or "possible spoof"),
                warning=engine.warning,
            )

    # 3) Embedding & matching
    probe = engine.extract_embedding(img, det)
    if not req.candidates:
        return IdentifyResponse(
            engine_mode=engine.engine_mode,
            model_name=model_name,
            decision="unknown",
            face_count=1,
            bbox=bbox_obj,
            quality=q,
            liveness=liveness_res,
            failure_reason="No enrolled staff templates found for this school",
            warning=engine.warning,
        )

    ranked = engine.match_candidates(probe, [(c.staff_id, c.embedding) for c in req.candidates])
    top_matches = [{"staff_id": sid, "score": round(sim, 4)} for sid, sim in ranked[:3]]
    best_staff_id, best_sim = ranked[0] if ranked else (None, 0.0)
    confidence = round(max(0.0, min(1.0, best_sim)), 4)

    if best_staff_id and best_sim >= match_thresh:
        decision = "match"
        reason = None
    elif best_staff_id and best_sim >= review_thresh:
        decision = "review_required"
        reason = f"Confidence {best_sim:.2f} is below auto-match threshold {match_thresh:.2f}; manual verification needed"
    else:
        decision = "unknown"
        reason = "No matching staff member found"

    return IdentifyResponse(
        engine_mode=engine.engine_mode,
        model_name=model_name,
        decision=decision,  # type: ignore[arg-type]
        staff_id=best_staff_id if decision in ("match", "review_required") else None,
        confidence=confidence,
        best_similarity=round(best_sim, 4),
        face_count=1,
        bbox=bbox_obj,
        quality=q,
        liveness=liveness_res,
        failure_reason=reason,
        top_matches=top_matches,
        warning=engine.warning,
    )


@app.post("/v1/verify", response_model=VerifyResponse, dependencies=[Depends(verify_api_key)])
def verify(req: VerifyRequest) -> VerifyResponse:
    try:
        img = decode_base64_image(req.image)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    thresh = req.match_threshold if req.match_threshold is not None else settings.match_threshold
    l_thresh = req.liveness_threshold if req.liveness_threshold is not None else settings.liveness_threshold
    raw = engine.detect_raw(img)
    if len(raw) != 1:
        return VerifyResponse(
            engine_mode=engine.engine_mode,
            verified=False,
            confidence=0.0,
            reason="no_face_detected" if len(raw) == 0 else "multiple_faces_detected",
            warning=engine.warning,
        )

    det = raw[0]
    q = evaluate_face_quality(img, det.bbox, det.landmarks, quality_threshold=settings.quality_threshold)
    liveness_res = None
    if req.require_liveness:
        frames = [decode_base64_image(f) for f in req.liveness_frames] if req.liveness_frames else []
        frames.append(img)
        liveness_res = engine.liveness.evaluate(frames, bbox=det.bbox, threshold=l_thresh)
        if not liveness_res.passed:
            return VerifyResponse(
                engine_mode=engine.engine_mode,
                verified=False,
                confidence=0.0,
                quality=q,
                liveness=liveness_res,
                reason="liveness_failed",
                warning=engine.warning,
            )

    probe = engine.extract_embedding(img, det)
    ranked = engine.match_candidates(probe, [("target", emb) for emb in req.reference_embeddings])
    best_sim = ranked[0][1] if ranked else 0.0
    verified = best_sim >= thresh
    return VerifyResponse(
        engine_mode=engine.engine_mode,
        verified=verified,
        confidence=round(max(0.0, min(1.0, best_sim)), 4),
        quality=q,
        liveness=liveness_res,
        reason=None if verified else f"similarity {best_sim:.2f} < {thresh:.2f}",
        warning=engine.warning,
    )
