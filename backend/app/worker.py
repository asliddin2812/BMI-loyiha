"""
worker.py — Fon vazifalarni boshqaruvchi modul.

FastAPI BackgroundTasks orqali video strimlarni mustaqil thread larda ishga tushiradi.
"""

import threading
import time
import numpy as np
from app.utils.logger import get_logger

logger = get_logger(__name__)

# Faol threadlar: {camera_id: threading.Thread}
_threads: dict[int, threading.Thread] = {}
# To'xtatish signallari: {camera_id: threading.Event}
_stop_events: dict[int, threading.Event] = {}

from app.video.frame_store import frame_store


def start_stream_worker(camera_id: int, url: str) -> bool:
    """
    Ko'rsatilgan kamera uchun alohida thread da video oqimini ishga tushiradi.
    """
    if camera_id in _threads and _threads[camera_id].is_alive():
        logger.warning(f"Kamera {camera_id} allaqachon faol.")
        return False

    stop_event = threading.Event()
    _stop_events[camera_id] = stop_event

    thread = threading.Thread(
        target=_stream_loop,
        args=(camera_id, url, stop_event),
        daemon=True,
        name=f"stream-cam-{camera_id}",
    )
    _threads[camera_id] = thread
    thread.start()
    logger.info(f"Kamera {camera_id} stream boshlandi: {url}")
    return True


def stop_stream_worker(camera_id: int) -> bool:
    """
    Ko'rsatilgan kamera strimini to'xtatadi.
    """
    if camera_id not in _stop_events:
        logger.warning(f"Kamera {camera_id} faol emas.")
        return False

    _stop_events[camera_id].set()
    
    # Threadni yakunlanishini kutamiz (maksimal 2 soniya)
    thread = _threads.get(camera_id)
    if thread and thread.is_alive():
        thread.join(timeout=2.0)
    
    frame_store.remove_frame(camera_id)
    logger.info(f"Kamera {camera_id} to'xtatildi.")
    return True


def get_active_workers() -> list[dict]:
    """
    Hozir ishlayotgan strimlar haqida ma'lumot qaytaradi.
    """
    return [
        {
            "camera_id": cam_id,
            "thread_name": t.name,
            "alive": t.is_alive(),
        }
        for cam_id, t in _threads.items()
    ]


def stop_all_workers() -> None:
    """Barcha faol strimlarni to'xtatadi (server yopilayotganda ishlatiladi)."""
    for cam_id in list(_stop_events.keys()):
        stop_stream_worker(cam_id)
    logger.info("Barcha strimlar to'xtatildi.")


# ─── Ichki loop ───────────────────────────────────────────────────────────────

def _stream_loop(camera_id: int, url: str, stop_event: threading.Event) -> None:
    """Kamera oqimini o'qib pipeline ga uzatuvchi asosiy loop."""
    import cv2
    from app.core.pipeline import VisionPipeline
    from app.database.base import SessionLocal
    from app.core.config import settings

    pipeline = VisionPipeline()
    db = SessionLocal()
    frame_count = 0
    cap = None
    use_dummy = False

    try:
        if url.isdigit():
            source = int(url)
            cap = cv2.VideoCapture(source, cv2.CAP_DSHOW)
        else:
            cap = cv2.VideoCapture(url)

        if not cap or not cap.isOpened():
            logger.error(f"Kamera {camera_id} ochilmadi: {url}. Test rejimida davom etamiz (Qora ekran).")
            use_dummy = True

        last_boxes = []

        while not stop_event.is_set():
            if not use_dummy:
                ret, frame = cap.read()
                if not ret:
                    logger.warning(f"Kamera {camera_id}: kadr o'qib bo'lmadi. Qayta urinish...")
                    time.sleep(1)
                    continue
            else:
                frame = np.zeros((480, 640, 3), dtype=np.uint8)
                cv2.putText(frame, f"Kamera {camera_id} (No Signal)", (50, 240), cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 255), 2)
                time.sleep(0.04)

            frame_count += 1
            
            # Har N-kadrda bir marta tahlil qilamiz (FPS oshirish uchun)
            if not use_dummy and frame_count % settings.FRAME_SKIP == 0:
                try:
                    # Model kadrni tahlil qilib bazaga yozadi
                    last_boxes = pipeline.process_frame(frame, camera_id, db)
                except Exception as e:
                    logger.error(f"Kamera {camera_id} pipeline xatosi: {e}")
                    last_boxes = [] # Xato bo'lsa, eski boxlarni tozlaymiz

            # Ekranga chizish uchun nusxa
            display_frame = frame.copy()
            
            if last_boxes:
                for p in last_boxes:
                    x1, y1, x2, y2 = map(int, p["bbox"])
                    person_id = p.get("person_id", "?")
                    full_name = p.get("full_name", "")
                    
                    # Rang: bazada bor = yashil, noma'lum = sariq
                    if person_id != "?":
                        color = (0, 255, 0)  # Yashil — aniqlandi
                        text = f"#{person_id} {full_name}"
                    else:
                        color = (0, 255, 255)  # Sariq — aniqlanmadi
                        text = f"T-{p['track_id']}"
                    
                    cv2.rectangle(display_frame, (x1, y1), (x2, y2), color, 2)
                    # Matn uchun fon
                    (tw, th), _ = cv2.getTextSize(text, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
                    cv2.rectangle(display_frame, (x1, max(0, y1 - th - 10)), (x1 + tw + 4, max(0, y1 - 2)), color, -1)
                    cv2.putText(display_frame, text, (x1 + 2, max(0, y1 - 6)), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 1)

            # JPEG formatiga o'girish
            _, buffer = cv2.imencode('.jpg', display_frame, [cv2.IMWRITE_JPEG_QUALITY, 60])
            frame_store.set_frame(camera_id, buffer.tobytes())
            
            time.sleep(0.01)

    except Exception as e:
        logger.error(f"Kamera {camera_id} loop xatosi: {e}")
    finally:
        if cap:
            cap.release()
        db.close()
        if camera_id in _threads:
            _threads.pop(camera_id, None)
        if camera_id in _stop_events:
            _stop_events.pop(camera_id, None)
        frame_store.remove_frame(camera_id)
        logger.info(f"Kamera {camera_id} stream yakunlandi. Jami kadrlar: {frame_count}")
