# ERP Biometric Service

> Production-ready **FastAPI + ONNX Runtime** facial recognition microservice powering the **Biometric Attendance** module in **Zexovo School ERP**.

Designed to be deployed **independently** on any cloud host (AWS ECS, Railway, Render, Fly.io, Google Cloud Run, DigitalOcean, or any Docker server) and consumed server-to-server by the Next.js ERP backend.

---

## Architecture

```text
┌───────────────────────────┐      HTTPS (WebRTC Webcam)      ┌──────────────────────────────┐
│  Browser (Admin / Kiosk)  │ ──────────────────────────────► │   Zexovo School ERP (Next.js)│
│  Full-screen Auto Scanner │ ◄────────────────────────────── │   /api/biometric/*           │
└───────────────────────────┘                                 │   AES-256-GCM Embeddings DB  │
                                                              └──────────────┬───────────────┘
                                                                             │ Server-to-Server
                                                                             │ X-Biometric-Key
                                                                             ▼
                                                              ┌──────────────────────────────┐
                                                              │   ERP Biometric Service      │
                                                              │   FastAPI + ONNX Runtime     │
                                                              │   • SCRFD (det_10g.onnx)     │
                                                              │   • ArcFace (w600k_r50.onnx) │
                                                              │   • Quality & Liveness Gate  │
                                                              └──────────────────────────────┘
```

- **Zero biometric storage here**: This service is **stateless**. All encrypted embeddings live in the ERP's PostgreSQL/Supabase database (AES-256-GCM encrypted at rest).
- **No browser CORS headaches**: Browsers only talk to the ERP web app; the ERP calls this service server-to-server.

---

## Features

- **Face Detection — SCRFD (`det_10g.onnx`)**: Fast anchor-decoded detection with 5-point landmarks and NMS.
- **Face Embeddings — ArcFace (`w600k_r50.onnx`)**: 112×112 similarity-aligned 512-d L2-normalized vectors.
- **Quality Validation**: Checks blur (Laplacian variance), brightness, contrast, face size, clipping, and head roll angle before matching or enrolling.
- **Hybrid Liveness Detection (Anti-Spoofing)**:
  - Passive FFT moiré/texture, YCrCb chroma richness, and specular glare detection
  - Multi-frame micro-motion check (rejects frozen photos/videos)
  - Optional MiniFASNet ONNX anti-spoof model hook (`LIVENESS_MODEL_PATH`)
- **Graceful Mode Reporting**: `/health` reports `onnx_scrfd_arcface` (production) or `opencv_dev_fallback` (local dev when models aren't downloaded yet). Enforced fail-closed with `BIOMETRIC_STRICT_MODE=true`.
- **Shared-Secret Security**: Optional `X-Biometric-Key` header authentication on every `/v1/*` endpoint.

---

## Quick Start (Local Development)

### 1. Install dependencies & download ONNX models

```bash
pip install -r requirements.txt
python download_models.py
```

This downloads InsightFace `buffalo_l` and extracts:
- `models/det_10g.onnx` (~16.9 MB) — SCRFD detector
- `models/w600k_r50.onnx` (~174.4 MB) — ArcFace recognizer

### 2. Configure environment

```bash
cp .env.example .env
```

### 3. Run the server

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8010 --reload
```

Verify health:

```bash
curl http://127.0.0.1:8010/health
```

Expected response when ONNX models are loaded:

```json
{
  "status": "ok",
  "engine_mode": "onnx_scrfd_arcface",
  "onnx_runtime_available": true,
  "scrfd_loaded": true,
  "arcface_loaded": true,
  "detector_name": "scrfd-10g-bnkps",
  "model_name": "arcface-w600k_r50",
  "embedding_dim": 512,
  "warning": null
}
```

Interactive OpenAPI docs are available at `http://127.0.0.1:8010/docs`.

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `BIOMETRIC_API_KEY` | *(empty)* | Shared secret required in `X-Biometric-Key` header. **Always set in production.** |
| `BIOMETRIC_STRICT_MODE` | `false` (`true` in Docker) | When `true`, returns `503` if SCRFD/ArcFace ONNX models are missing. |
| `PORT` | `8010` | HTTP listen port (auto-injected by Railway, Render, Cloud Run, ECS, etc.). |
| `WORKERS` | `2` | Uvicorn worker processes (use `1` on 1 GB RAM containers). |
| `MODELS_DIR` | `./models` | Directory containing ONNX model files. |
| `SCRFD_MODEL_PATH` | `./models/det_10g.onnx` | Path to SCRFD detector ONNX model. |
| `ARCFACE_MODEL_PATH` | `./models/w600k_r50.onnx` | Path to ArcFace recognizer ONNX model. |
| `LIVENESS_MODEL_PATH` | `./models/minifasnet_v2.onnx` | Optional MiniFASNet anti-spoofing ONNX model. |
| `DETECTION_THRESHOLD` | `0.50` | Default face detection confidence threshold. |
| `MATCH_THRESHOLD` | `0.62` | Default cosine similarity threshold for auto-match. |
| `REVIEW_THRESHOLD` | `0.48` | Default threshold for manual verification fallback. |
| `LIVENESS_THRESHOLD` | `0.55` | Default liveness anti-spoof threshold. |
| `QUALITY_THRESHOLD` | `0.45` | Default image quality threshold. |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated CORS origins (only relevant for direct browser requests). |

---

## API Reference

All `/v1/*` endpoints require header `X-Biometric-Key: <BIOMETRIC_API_KEY>` when `BIOMETRIC_API_KEY` is configured.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Engine mode, loaded ONNX models, and service status |
| `POST` | `/v1/detect` | Detect faces, bounding boxes, 5-point landmarks, and quality scores |
| `POST` | `/v1/quality` | Evaluate image quality of the primary face |
| `POST` | `/v1/liveness` | Run passive + multi-frame anti-spoofing check |
| `POST` | `/v1/enroll/extract` | Validate multiple samples and extract 512-d ArcFace embeddings |
| `POST` | `/v1/identify` | Run quality + liveness + 1:N cosine matching against enrolled staff |
| `POST` | `/v1/verify` | Run 1:1 verification against a specific staff member's embeddings |

---

## Docker & Production Deployment

The included `Dockerfile` bakes both ONNX models into the image at build time, runs as a non-root user (`biometric`, UID `1001`), dynamically reads `$PORT` and `$WORKERS`, and includes a `/health` check.

### Build & Run Locally with Docker

```bash
docker build -t erp-biometric-service .
docker run -d \
  -p 8010:8010 \
  -e BIOMETRIC_API_KEY=your-strong-secret \
  --name erp-biometric \
  erp-biometric-service
```

### Recommended Specs

- **CPU / RAM**: **1 vCPU / 2 GB RAM** (ONNX Runtime CPU + 2 workers). On 1 GB instances, set `WORKERS=1`.
- **Supported Hosts**: AWS ECS, Railway, Render, Fly.io, Google Cloud Run, DigitalOcean App Platform, or any Docker VPS.
- **Health Check Path**: `/health`

### Connect From Zexovo School ERP

Set these environment variables in your ERP web app (`Zexovo_School`):

```env
BIOMETRIC_AI_URL=https://your-deployed-biometric-service.com
BIOMETRIC_AI_API_KEY=<exact-same-value-as-BIOMETRIC_API_KEY>
BIOMETRIC_ENCRYPTION_KEY=<permanent-32-byte-base64-key>
# Optional timeout override in ms (default: 25000)
BIOMETRIC_AI_TIMEOUT_MS=25000
```

> **Security Reminder**: Never rotate `BIOMETRIC_ENCRYPTION_KEY` after enrolling staff — doing so makes previously encrypted embeddings undecryptable.

---

## Project Structure

```text
ERP-Biometric-Service/
├── app/
│   ├── main.py                # FastAPI app, routes, API key auth, CORS
│   ├── config.py              # Environment configuration loader
│   ├── schemas.py             # Pydantic request/response models
│   ├── engine.py              # Orchestrator (SCRFD + ArcFace + quality + liveness)
│   ├── detector_scrfd.py      # ONNX Runtime SCRFD detector + NMS
│   ├── recognizer_arcface.py  # ONNX Runtime ArcFace 512-d embedder
│   ├── image_utils.py         # Base64 decode & 112×112 5-point face alignment
│   ├── quality.py             # Blur, brightness, contrast, size, pose checks
│   └── liveness.py            # Passive FFT/chroma/glare + multi-frame anti-spoof
├── tests/
│   └── test_service.py        # FastAPI & core logic tests
├── download_models.py         # Downloads det_10g.onnx & w600k_r50.onnx
├── Dockerfile                 # Production container with baked-in ONNX models
├── requirements.txt           # Python dependencies
└── .env.example               # Environment template
```

---

## Testing

```bash
pytest -v
```

---

## Troubleshooting

| Symptom | Cause / Fix |
|---|---|
| `engine_mode: "opencv_dev_fallback"` | ONNX models missing or `onnxruntime` not installed. Run `python download_models.py` and restart. |
| `401 Invalid or missing X-Biometric-Key` | `BIOMETRIC_AI_API_KEY` on ERP doesn't match `BIOMETRIC_API_KEY` on this service. |
| `503 Biometric AI service unavailable` | `BIOMETRIC_STRICT_MODE=true` without ONNX models in `MODELS_DIR`, or ERP can't reach `BIOMETRIC_AI_URL`. |
| Slow cold starts on free PaaS tiers | Increase `BIOMETRIC_AI_TIMEOUT_MS` on ERP (e.g. `45000`) or use an always-on instance. |
