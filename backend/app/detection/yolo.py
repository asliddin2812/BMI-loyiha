import numpy as np
from ultralytics import YOLO
from app.core.config import settings


class PersonDetector:
    """YOLOv8 yordamida shaxslarni aniqlash va kuzatish."""

    def __init__(self):
        self.model = YOLO(settings.YOLO_MODEL_PATH)

    def track(self, frame: np.ndarray) -> list[dict]:
        """
        Kadrdan shaxslarni aniqlab, kuzatish ID lari bilan qaytaradi.

        Returns:
            [{"track_id": int, "bbox": [x1,y1,x2,y2], "center": [cx, cy], "conf": float}]
        """
        results = self.model.track(
            frame,
            persist=True,
            classes=[0],      # faqat 0 = 'person' sinfi
            verbose=False,
        )
        processed = []

        boxes_data = results[0].boxes
        if boxes_data.id is None:
            return processed

        boxes = boxes_data.xyxy.int().cpu().tolist()
        ids = boxes_data.id.int().cpu().tolist()
        confs = boxes_data.conf.float().cpu().tolist()

        for box, track_id, conf in zip(boxes, ids, confs):
            x1, y1, x2, y2 = box
            center = [(x1 + x2) / 2, (y1 + y2) / 2]
            processed.append({
                "track_id": track_id,
                "bbox": [x1, y1, x2, y2],
                "center": center,
                "conf": round(conf, 3),
            })

        return processed