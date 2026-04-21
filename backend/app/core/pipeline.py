import base64
import pickle
import cv2
import numpy as np
import random
from datetime import datetime, timedelta
from sqlalchemy.orm import Session

from app.detection.yolo import PersonDetector
from app.face.analyzer import FaceAnalyzer
from app.database.models import Person, Trajectory
from app.core.config import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)


class VisionPipeline:
    def __init__(self):
        self.detector = PersonDetector()
        self.extractor = FaceAnalyzer()
        self._track_to_person: dict[str, int] = {}
        self.face_match_threshold = 0.55

    def process_frame(self, frame: np.ndarray, camera_id: int, db: Session) -> list[dict]:
        results = self.detector.track(frame)
        processed_data = []

        if not results:
            return []

        now = datetime.utcnow() + timedelta(hours=settings.TIMEZONE_OFFSET)

        for res in results:
            track_id = str(res["track_id"])
            track_key = f"{camera_id}_{track_id}"
            bbox = res["bbox"]
            center = res["center"]

            person_info_for_frame = {
                "person_id": "?",
                "track_id": track_id,
                "bbox": bbox,
                "full_name": "Aniqlanmoqda..."
            }

            try:
                crop = self._crop(frame, bbox)
                if crop is None:
                    person_info_for_frame["full_name"] = "Noma'lum shaxs"
                    processed_data.append(person_info_for_frame)
                    continue

                vector = self.extractor.extract(crop)

                person = None
                matched_by_face = False
                best_match_score = 0.0

                if vector is not None:
                    person, best_match_score = self._find_person_by_face(vector, db)
                    if person is not None:
                        matched_by_face = True
                        logger.info(
                            f"✅ TOPILDI (Face): Track {track_key} → Shaxs #{person.id} "
                            f"(score: {best_match_score:.3f})"
                        )

                if person is None and track_key in self._track_to_person:
                    cached_person_id = self._track_to_person[track_key]
                    person = db.query(Person).filter(Person.id == cached_person_id).first()

                    if person:
                        logger.info(f"📌 TOPILDI (Track cache): Track {track_key} → Shaxs #{person.id}")
                    else:
                        del self._track_to_person[track_key]
                        person = None

                if person is None:
                    person = Person(
                        external_id=f"cam_{camera_id}_{now.strftime('%Y%m%d%H%M%S')}_{random.randint(1000, 9999)}",
                        appearance_vector=pickle.dumps(vector) if vector is not None else None,
                        last_camera_id=camera_id,
                        created_at=now
                    )

                    self._save_thumbnail(person, crop)

                    db.add(person)
                    db.commit()
                    db.refresh(person)

                    if vector is not None:
                        logger.info(f"🆕 YANGI SHAXS: #{person.id} (yuz bilan) — Kamera {camera_id}")
                    else:
                        logger.info(f"🆕 YANGI SHAXS: #{person.id} (yuz aniqlanmadi) — Kamera {camera_id}")

                else:
                    person.last_camera_id = camera_id
                    person.created_at = now

                    # REAL FIX: Har safar (ayniqsa xira kameradan) vektor olinganda uni ustidan 
                    # yozvorish (overwrite) oqibatida sifatli yuzlar o'chib ketib, vektor "drift" bo'layotgan edi.
                    # Qasddan bu yerni o'chirib qo'yamiz. Faqat 1 marta yaxshi vektor olinadi!
                    # Agar qo'lda yuklangan (registered) bo'lsa umuman teginmaymiz.
                    
                    # Thumbnail ni faqat yo'q bo'lsa qo'shamiz
                    if vector is not None and person.thumbnail is None:
                        self._save_thumbnail(person, crop)

                    db.commit()

                self._track_to_person[track_key] = person.id

                last_traj = (
                    db.query(Trajectory)
                    .filter(Trajectory.person_id == person.id)
                    .order_by(Trajectory.timestamp.desc())
                    .first()
                )

                should_save_trajectory = False

                if not last_traj:
                    should_save_trajectory = True
                elif last_traj.camera_id != camera_id:
                    should_save_trajectory = True
                else:
                    time_diff = (now - last_traj.timestamp).total_seconds()
                    if time_diff > 300:
                        should_save_trajectory = True

                if should_save_trajectory:
                    new_traj = Trajectory(
                        person_id=person.id,
                        camera_id=camera_id,
                        x=float(center[0]),
                        y=float(center[1]),
                        timestamp=now
                    )
                    db.add(new_traj)
                    db.commit()

                person_info_for_frame["person_id"] = person.id
                if person.full_name and person.full_name.strip():
                    person_info_for_frame["full_name"] = person.full_name
                elif vector is not None:
                    person_info_for_frame["full_name"] = f"Shaxs #{person.id}"
                else:
                    person_info_for_frame["full_name"] = f"Shaxs #{person.id} (yuz yo'q)"

            except Exception as e:
                logger.error(f"Pipeline xatolik: {e}", exc_info=True)
                db.rollback()
                person_info_for_frame["full_name"] = "Noma'lum shaxs"

            processed_data.append(person_info_for_frame)

        return processed_data

    def _find_person_by_face(self, query_vector: np.ndarray, db: Session):
        candidates = db.query(Person).filter(Person.appearance_vector.isnot(None)).all()

        if not candidates:
            return None, 0.0

        valid_ids = []
        valid_vectors = []

        for candidate in candidates:
            try:
                saved_vector = pickle.loads(candidate.appearance_vector)
                saved_vector = self._normalize_vector(saved_vector)
                if saved_vector is not None:
                    valid_ids.append(candidate.id)
                    valid_vectors.append(saved_vector)
            except Exception as e:
                logger.warning(f"Vector o'qishda xatolik, Person #{candidate.id}: {e}")

        if not valid_vectors:
            return None, 0.0

        query_vector = self._normalize_vector(query_vector)
        if query_vector is None:
            return None, 0.0

        cand_vectors = np.array(valid_vectors, dtype=np.float32)
        scores = np.dot(cand_vectors, query_vector)

        best_idx = int(np.argmax(scores))
        best_score = float(scores[best_idx])

        top_indices = np.argsort(scores)[::-1][:3]
        for idx in top_indices:
            logger.info(f"Candidate person_id={valid_ids[idx]}, score={float(scores[idx]):.3f}")

        if best_score >= self.face_match_threshold:
            matched_person_id = valid_ids[best_idx]
            person = db.query(Person).filter(Person.id == matched_person_id).first()
            return person, best_score

        logger.info(f"❌ Face match topilmadi. Eng yaxshi score: {best_score:.3f}")
        return None, best_score

    def _normalize_vector(self, vector):
        if vector is None:
            return None

        vector = np.asarray(vector, dtype=np.float32).flatten()
        norm = np.linalg.norm(vector)

        if norm == 0:
            return None

        return vector / norm

    def _save_thumbnail(self, person: Person, image: np.ndarray):
        try:
            _, buffer = cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, 80])
            person.thumbnail = base64.b64encode(buffer).decode("utf-8")
        except Exception as e:
            logger.warning(f"Thumbnail yaratishda xatolik: {e}")

    @staticmethod
    def _crop(frame: np.ndarray, bbox: list[int]) -> np.ndarray | None:
        x1, y1, x2, y2 = bbox
        h, w = frame.shape[:2]

        x1 = max(0, int(x1))
        y1 = max(0, int(y1))
        x2 = min(w, int(x2))
        y2 = min(h, int(y2))

        if x2 <= x1 or y2 <= y1:
            return None

        return frame[y1:y2, x1:x2]