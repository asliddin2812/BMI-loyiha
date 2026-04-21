import threading
import cv2
from app.core.pipeline import VisionPipeline
from app.database.base import SessionLocal


class StreamManager:
    def __init__(self):
        self.pipeline = VisionPipeline()
        self._active: dict[int, threading.Event] = {}  # camera_id → stop event

    def run_stream(self, camera_id: int, url: str):
        """Kamera strimini o'qib, har 5-kadrda tahlil qiladi."""
        stop_event = threading.Event()
        self._active[camera_id] = stop_event

        source = int(url) if url.isdigit() else url
        cap = cv2.VideoCapture(source)
        db = SessionLocal()
        frame_count = 0

        try:
            while cap.isOpened() and not stop_event.is_set():
                ret, frame = cap.read()
                if not ret:
                    break

                frame_count += 1
                if frame_count % 5 == 0:  # Har 5-kadrda bir marta tahlil
                    self.pipeline.process_frame(frame, camera_id, db)
        finally:
            cap.release()
            db.close()
            self._active.pop(camera_id, None)

    def stop_stream(self, camera_id: int):
        """Strimni to'xtatadi."""
        if camera_id in self._active:
            self._active[camera_id].set()

    def get_active_streams(self) -> list[int]:
        """Faol strimlar camera_id ro'yxatini qaytaradi."""
        return list(self._active.keys())