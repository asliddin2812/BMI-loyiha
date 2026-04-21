from sqlalchemy.orm import Session
from app.database.models import Trajectory, Person


class TrajectoryService:
    """
    Shaxslarning harakat yo'llari bilan ishlash servisi.
    """

    @staticmethod
    def get_by_person(
        db: Session,
        person_id: int,
        camera_id: int | None = None,
        limit: int = 200,
    ) -> list[Trajectory]:
        """
        Shaxsning trayektoriyasini qaytaradi.
        camera_id bilan filterlash mumkin.
        """
        q = db.query(Trajectory).filter(Trajectory.person_id == person_id)
        if camera_id is not None:
            q = q.filter(Trajectory.camera_id == camera_id)
        return q.order_by(Trajectory.timestamp.asc()).limit(limit).all()

    @staticmethod
    def get_path_as_points(
        db: Session,
        person_id: int,
        camera_id: int | None = None,
        limit: int = 200,
    ) -> list[tuple[float, float]]:
        """
        Shaxsning harakat yo'lini (x, y) nuqtalar ro'yxati sifatida qaytaradi.
        Vizualizatsiya va tahlil uchun qulay.
        """
        rows = TrajectoryService.get_by_person(db, person_id, camera_id, limit)
        return [(row.x, row.y) for row in rows]

    @staticmethod
    def delete_by_person(db: Session, person_id: int) -> int:
        """
        Shaxsga tegishli barcha trayektoriyalarni o'chiradi.
        O'chirilgan yozuvlar sonini qaytaradi.
        """
        deleted = (
            db.query(Trajectory)
            .filter(Trajectory.person_id == person_id)
            .delete(synchronize_session=False)
        )
        db.commit()
        return deleted

    @staticmethod
    def get_cameras_seen(db: Session, person_id: int) -> list[int]:
        """
        Shaxs ko'ringan kameralar ID ro'yxatini qaytaradi.
        """
        rows = (
            db.query(Trajectory.camera_id)
            .filter(Trajectory.person_id == person_id)
            .distinct()
            .all()
        )
        return [r.camera_id for r in rows]

    @staticmethod
    def get_person_direction(db: Session, person_id: int, camera_id: int | None = None) -> str:
        """
        Shaxsning harakat yo'nalishini aniqlaydi.
        Agar camera_id berilsa, ushbu kameradagi yo'nalishi aniqlanadi.
        """
        from app.trajectory.analyzer import TrajectoryAnalyzer
        points = TrajectoryService.get_path_as_points(db, person_id, camera_id)
        return TrajectoryAnalyzer.calculate_direction(points)
