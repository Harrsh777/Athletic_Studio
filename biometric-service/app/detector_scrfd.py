from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import cv2
import numpy as np

try:
    import onnxruntime as ort  # type: ignore
except ImportError:
    ort = None


@dataclass
class RawDetection:
    bbox: list[float]  # [x1, y1, x2, y2, score]
    landmarks: list[list[float]]  # 5 x [x, y]


def _distance2bbox(points: np.ndarray, distance: np.ndarray) -> np.ndarray:
    x1 = points[:, 0] - distance[:, 0]
    y1 = points[:, 1] - distance[:, 1]
    x2 = points[:, 0] + distance[:, 2]
    y2 = points[:, 1] + distance[:, 3]
    return np.stack([x1, y1, x2, y2], axis=-1)


def _distance2kps(points: np.ndarray, distance: np.ndarray) -> np.ndarray:
    preds = []
    for i in range(0, distance.shape[1], 2):
        px = points[:, 0] + distance[:, i]
        py = points[:, 1] + distance[:, i + 1]
        preds.append(px)
        preds.append(py)
    return np.stack(preds, axis=-1)


def _nms(dets: np.ndarray, thresh: float = 0.4) -> list[int]:
    x1, y1, x2, y2, scores = dets[:, 0], dets[:, 1], dets[:, 2], dets[:, 3], dets[:, 4]
    areas = (x2 - x1 + 1) * (y2 - y1 + 1)
    order = scores.argsort()[::-1]
    keep: list[int] = []
    while order.size > 0:
        i = int(order[0])
        keep.append(i)
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])
        w = np.maximum(0.0, xx2 - xx1 + 1)
        h = np.maximum(0.0, yy2 - yy1 + 1)
        inter = w * h
        ovr = inter / (areas[i] + areas[order[1:]] - inter)
        inds = np.where(ovr <= thresh)[0]
        order = order[inds + 1]
    return keep


class SCRFDDetector:
    """ONNX Runtime SCRFD face detector (supports det_10g.onnx / scrfd_*_bnkps.onnx)."""

    def __init__(self, model_path: Path, input_size: tuple[int, int] = (640, 640)):
        self.model_path = model_path
        self.input_size = input_size
        self.session = None
        self.input_name: str | None = None
        self.output_names: list[str] = []
        self._feat_stride_fpn = [8, 16, 32]
        self._num_anchors = 2
        self._use_kps = False
        self._center_cache: dict[tuple[int, int, int], np.ndarray] = {}
        self._load()

    def _load(self) -> None:
        if ort is None or not self.model_path.exists():
            return
        self.session = ort.InferenceSession(str(self.model_path), providers=["CPUExecutionProvider"])
        self.input_name = self.session.get_inputs()[0].name
        outputs = self.session.get_outputs()
        self.output_names = [o.name for o in outputs]
        if len(outputs) == 6:
            self._feat_stride_fpn = [8, 16, 32]
            self._num_anchors = 2
            self._use_kps = False
        elif len(outputs) == 9:
            self._feat_stride_fpn = [8, 16, 32]
            self._num_anchors = 2
            self._use_kps = True
        elif len(outputs) == 10:
            self._feat_stride_fpn = [8, 16, 32, 64, 128]
            self._num_anchors = 1
            self._use_kps = False
        elif len(outputs) == 15:
            self._feat_stride_fpn = [8, 16, 32, 64, 128]
            self._num_anchors = 1
            self._use_kps = True

    @property
    def loaded(self) -> bool:
        return self.session is not None

    def detect(self, image_bgr: np.ndarray, threshold: float = 0.50, nms_threshold: float = 0.40) -> list[RawDetection]:
        if self.session is None or self.input_name is None:
            raise RuntimeError("SCRFD ONNX model is not loaded")

        im_ratio = float(image_bgr.shape[0]) / float(image_bgr.shape[1])
        model_w, model_h = self.input_size
        model_ratio = float(model_h) / float(model_w)
        if im_ratio > model_ratio:
            new_h = model_h
            new_w = int(new_h / im_ratio)
        else:
            new_w = model_w
            new_h = int(new_w * im_ratio)
        det_scale = float(new_h) / float(image_bgr.shape[0])
        resized = cv2.resize(image_bgr, (new_w, new_h))
        det_img = np.zeros((model_h, model_w, 3), dtype=np.uint8)
        det_img[:new_h, :new_w, :] = resized

        blob = cv2.dnn.blobFromImage(det_img, 1.0 / 128.0, (model_w, model_h), (127.5, 127.5, 127.5), swapRB=True)
        net_outs = self.session.run(self.output_names, {self.input_name: blob})

        fmc = len(self._feat_stride_fpn)
        scores_list, bboxes_list, kpss_list = [], [], []
        for idx, stride in enumerate(self._feat_stride_fpn):
            scores = net_outs[idx]
            bbox_preds = net_outs[idx + fmc] * stride
            if self._use_kps:
                kps_preds = net_outs[idx + fmc * 2] * stride
            height = model_h // stride
            width = model_w // stride
            key = (height, width, stride)
            if key in self._center_cache:
                anchor_centers = self._center_cache[key]
            else:
                anchor_centers = np.stack(np.mgrid[:height, :width][::-1], axis=-1).astype(np.float32)
                anchor_centers = (anchor_centers * stride).reshape((-1, 2))
                if self._num_anchors > 1:
                    anchor_centers = np.stack([anchor_centers] * self._num_anchors, axis=1).reshape((-1, 2))
                self._center_cache[key] = anchor_centers

            pos_inds = np.where(scores >= threshold)[0]
            bboxes = _distance2bbox(anchor_centers, bbox_preds)
            scores_list.append(scores[pos_inds])
            bboxes_list.append(bboxes[pos_inds])
            if self._use_kps:
                kpss = _distance2kps(anchor_centers, kps_preds).reshape((-1, 5, 2))
                kpss_list.append(kpss[pos_inds])

        if not scores_list:
            return []
        scores_all = np.vstack(scores_list).ravel()
        bboxes_all = np.vstack(bboxes_list) / det_scale
        if scores_all.size == 0:
            return []

        order = scores_all.argsort()[::-1]
        pre_det = np.hstack((bboxes_all, scores_all[:, None])).astype(np.float32)[order, :]
        keep = _nms(pre_det, thresh=nms_threshold)
        det = pre_det[keep, :]

        kpss_all = np.vstack(kpss_list)[order, :, :][keep, :, :] / det_scale if self._use_kps and kpss_list else None

        results: list[RawDetection] = []
        for i in range(det.shape[0]):
            bbox = [float(det[i, 0]), float(det[i, 1]), float(det[i, 2]), float(det[i, 3]), float(det[i, 4])]
            lm = kpss_all[i].tolist() if kpss_all is not None else []
            results.append(RawDetection(bbox=bbox, landmarks=lm))
        return results
