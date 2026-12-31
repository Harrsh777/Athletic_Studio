"""
Helper script to download SCRFD (det_10g.onnx) and ArcFace (w600k_r50.onnx)
ONNX models from InsightFace's public buffalo_l release into ./models/.

Usage:
    python download_models.py
"""
from __future__ import annotations

import shutil
import urllib.request
import zipfile
from pathlib import Path

MODELS_DIR = Path(__file__).resolve().parent / "models"
BUFFALO_URL = "https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_l.zip"


def main() -> None:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    zip_path = MODELS_DIR / "buffalo_l.zip"
    det_dst = MODELS_DIR / "det_10g.onnx"
    rec_dst = MODELS_DIR / "w600k_r50.onnx"

    if det_dst.exists() and rec_dst.exists():
        print("SCRFD (det_10g.onnx) and ArcFace (w600k_r50.onnx) already exist in ./models.")
        return

    print(f"Downloading {BUFFALO_URL} ...")
    urllib.request.urlretrieve(BUFFALO_URL, zip_path)

    print("Extracting det_10g.onnx and w600k_r50.onnx ...")
    with zipfile.ZipFile(zip_path, "r") as zf:
        for member in zf.namelist():
            if member.endswith("det_10g.onnx"):
                with zf.open(member) as src, open(det_dst, "wb") as dst:
                    shutil.copyfileobj(src, dst)
            elif member.endswith("w600k_r50.onnx"):
                with zf.open(member) as src, open(rec_dst, "wb") as dst:
                    shutil.copyfileobj(src, dst)

    zip_path.unlink(missing_ok=True)
    print(f"Done! Models saved to: {MODELS_DIR}")
    print(f"  - {det_dst} ({det_dst.stat().st_size // (1024*1024)} MB)")
    print(f"  - {rec_dst} ({rec_dst.stat().st_size // (1024*1024)} MB)")


if __name__ == "__main__":
    main()
