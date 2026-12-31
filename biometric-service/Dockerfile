FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=8010 \
    WORKERS=2 \
    BIOMETRIC_STRICT_MODE=true \
    MODELS_DIR=/app/models

# Minimal OS libraries required by OpenCV / ONNX Runtime
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 \
    libgomp1 \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY download_models.py ./

# Bake SCRFD (det_10g.onnx) & ArcFace (w600k_r50.onnx) into the image
# so containers start fast on any cloud host with zero runtime downloads.
RUN python download_models.py

# Non-root user for container security
RUN useradd --system --uid 1001 biometric && chown -R biometric:biometric /app
USER biometric

EXPOSE 8010

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD sh -c 'curl -f http://localhost:${PORT:-8010}/health || exit 1'

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8010} --workers ${WORKERS:-2}"]
