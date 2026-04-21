import numpy as np
from collections import defaultdict
from dataclasses import dataclass, field


@dataclass
class Track:
    """Bitta kuzatilayotgan shaxs holati."""
    track_id: int
    bbox: list[int]          # [x1, y1, x2, y2]
    center: list[float]      # [cx, cy]
    conf: float
    hits: int = 1            # Necha marta aniqlangan
    age: int = 0             # Necha kadrdan beri yo'q
    feature: np.ndarray | None = None  # Face embedding


class DeepSortTracker:
    """
    Soddalashtirilgan DeepSORT tracker.

    YOLOv8 ning ichki track() metodi asosiy kuzatishni bajaradi.
    Bu modul ustiga:
      - Yo'qolgan tracklarni boshqarish (max_age)
      - Face vektori bilan tracklarni boyitish
      
    Eslatma: Bu tracker hozirgi ko'rinishida faqat bitta kamera ichida ishlaydi.
    Bir kameradan ikkinchisiga o'tishda shaxsni qayta aniqlash (Cross-Camera Tracking)
    uchun pipeline qismida FaceAnalyzer orqali olingan appearance_vector
    bazadagi shaxslar bilan solishtirilishi kerak (vektor o'xshashligi orqali).
    """

    def __init__(self, max_age: int = 30, min_hits: int = 2):
        """
        Args:
            max_age:  Kadr sonida shaxs ko'rinmasa, trackni o'chirish
            min_hits: Tasdiqlangan track deb sanash uchun minimal aniqlanish soni
        """
        self.max_age = max_age
        self.min_hits = min_hits
        self._tracks: dict[int, Track] = {}  # track_id → Track

    # ─── Asosiy metod ─────────────────────────────────────────────────────────

    def update(self, detections: list[dict]) -> list[Track]:
        """
        Yangi aniqlanishlar ro'yxatini qabul qilib, joriy tracklarni yangilaydi.

        Args:
            detections: YOLOv8 + FaceAnalyzer dan kelgan:
                [{"track_id": int, "bbox": [...], "center": [...],
                  "conf": float, "feature": np.ndarray|None}]

        Returns:
            Tasdiqlangan (confirmed) tracklarning ro'yxati
        """
        detected_ids = set()

        for det in detections:
            tid = det["track_id"]
            detected_ids.add(tid)

            if tid in self._tracks:
                # Mavjud trackni yangilash
                t = self._tracks[tid]
                t.bbox = det["bbox"]
                t.center = det["center"]
                t.conf = det["conf"]
                t.hits += 1
                t.age = 0
                if det.get("feature") is not None:
                    t.feature = det["feature"]
            else:
                # Yangi track yaratish
                self._tracks[tid] = Track(
                    track_id=tid,
                    bbox=det["bbox"],
                    center=det["center"],
                    conf=det["conf"],
                    feature=det.get("feature"),
                )

        # Ko'rinmagan tracklarning yoshini oshirish
        for tid in list(self._tracks):
            if tid not in detected_ids:
                self._tracks[tid].age += 1
                if self._tracks[tid].age > self.max_age:
                    del self._tracks[tid]

        # Faqat tasdiqlangan tracklarni qaytarish
        return [t for t in self._tracks.values() if t.hits >= self.min_hits]

    # ─── Yordamchi metodlar ───────────────────────────────────────────────────

    def get_track(self, track_id: int) -> Track | None:
        """ID bo'yicha trackni qaytaradi."""
        return self._tracks.get(track_id)

    def active_ids(self) -> list[int]:
        """Hozir faol track_id lar ro'yxati."""
        return list(self._tracks.keys())

    def reset(self) -> None:
        """Barcha tracklarni tozalaydi (kamera to'xtatilganda)."""
        self._tracks.clear()

    def __len__(self) -> int:
        return len(self._tracks)
