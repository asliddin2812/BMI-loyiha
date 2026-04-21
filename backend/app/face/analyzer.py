import os
os.environ["TF_ENABLE_ONEDNN_OPTS"] = "0"

import cv2
import numpy as np
from deepface import DeepFace
from app.utils.logger import get_logger

logger = get_logger(__name__)


class FaceAnalyzer:
    """
    Face embedding olish uchun kuchaytirilgan analyzer.
    Detector: yunet — retinaface ga nisbatan 10x tezroq, aniqlik yaxshi.
    """

    def __init__(self):
        self.model_name = "Facenet512"
        # yunet: tez, GPU shart emas, kamera rasmlarida yaxshi ishlaydi
        # retinaface dan 10x tez, opencv dan 2x aniq
        self.detector_backend = "yunet"

    def extract(self, image: np.ndarray) -> np.ndarray | None:
        if image is None or image.size == 0:
            return None

        try:
            prepared = self._prepare_image(image)
            rgb = cv2.cvtColor(prepared, cv2.COLOR_BGR2RGB)

            embeddings = DeepFace.represent(
                img_path=rgb,
                model_name=self.model_name,
                detector_backend=self.detector_backend,
                enforce_detection=True,
                align=True
            )

            if not embeddings or len(embeddings) == 0:
                logger.warning("Embedding olinmadi")
                return None

            vector = np.asarray(embeddings[0]["embedding"], dtype=np.float32)
            vector = self._l2_normalize(vector)

            logger.debug("Face embedding muvaffaqiyatli olindi")
            return vector

        except Exception as e:
            logger.debug(f"Yuz topilmadi yoki embedding xatosi: {e}")
            return None

    def _prepare_image(self, image: np.ndarray) -> np.ndarray:
        img = image.copy()
        h, w = img.shape[:2]

        min_target = 220
        max_side = max(h, w)

        if max_side < min_target:
            scale = min_target / max_side
            new_w = int(w * scale)
            new_h = int(h * scale)
            img = cv2.resize(img, (new_w, new_h), interpolation=cv2.INTER_CUBIC)

        img = self._enhance_lighting(img)
        img = self._sharpen(img)
        return img

    def _enhance_lighting(self, image: np.ndarray) -> np.ndarray:
        try:
            ycrcb = cv2.cvtColor(image, cv2.COLOR_BGR2YCrCb)
            y, cr, cb = cv2.split(ycrcb)
            clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
            y = clahe.apply(y)
            merged = cv2.merge((y, cr, cb))
            return cv2.cvtColor(merged, cv2.COLOR_YCrCb2BGR)
        except Exception:
            return image

    def _sharpen(self, image: np.ndarray) -> np.ndarray:
        try:
            kernel = np.array([
                [0, -1, 0],
                [-1, 5, -1],
                [0, -1, 0]
            ], dtype=np.float32)
            return cv2.filter2D(image, -1, kernel)
        except Exception:
            return image

    @staticmethod
    def _l2_normalize(vector: np.ndarray) -> np.ndarray:
        norm = np.linalg.norm(vector)
        if norm == 0:
            return vector
        return vector / norm

    @staticmethod
    def cosine_similarity(vec1: np.ndarray, vec2: np.ndarray) -> float:
        norm1 = np.linalg.norm(vec1)
        norm2 = np.linalg.norm(vec2)
        if norm1 == 0 or norm2 == 0:
            return 0.0
        return float(np.dot(vec1, vec2) / (norm1 * norm2))