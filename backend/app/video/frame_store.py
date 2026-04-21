import threading

class FrameStore:
    def __init__(self):
        self.frames = {}
        self.lock = threading.Lock()

    def set_frame(self, camera_id: int, frame_bytes: bytes):
        with self.lock:
            self.frames[camera_id] = frame_bytes

    def get_frame(self, camera_id: int) -> bytes:
        with self.lock:
            return self.frames.get(camera_id, None)

    def remove_frame(self, camera_id: int):
        with self.lock:
            self.frames.pop(camera_id, None)

frame_store = FrameStore()
