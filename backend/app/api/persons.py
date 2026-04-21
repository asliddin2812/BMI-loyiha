from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, BackgroundTasks
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel
import pickle
import numpy as np
import cv2
import io
import uuid
import threading
import time
from PIL import Image as PILImage
from PIL.ImageOps import exif_transpose
from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any
import base64
import random

from app.database.base import get_db
from app.database.models import Person, Trajectory, User, Camera
from app.utils.dependencies import get_current_user
from app.face.analyzer import FaceAnalyzer
from app.core.config import settings

extractor = FaceAnalyzer()

VECTOR_CACHE = {
    "person_ids": [],
    "vectors": None,
    "loaded": False
}
VECTOR_CACHE_LOCK = threading.Lock()

# Search task'lar RAM da saqlanadi
# { task_id: { "status": "pending"|"done"|"error", "result": [...], "error": str, "created_at": float } }
SEARCH_TASKS: Dict[str, Any] = {}
SEARCH_TASKS_LOCK = threading.Lock()
TASK_TTL_SECONDS = 300  # 5 daqiqa

router = APIRouter(prefix="/persons", tags=["Persons"])


# ─── Sxemalar ─────────────────────────────────────────────────────────────────

class PersonResponse(BaseModel):
    id: int
    external_id: str
    full_name: Optional[str] = None
    passport_number: Optional[str] = None
    pinfl: Optional[str] = None
    phone_number: Optional[str] = None
    created_at: Optional[datetime] = None
    thumbnail: Optional[str] = None
    last_camera_id: Optional[int] = None
    is_registered: bool = False
    cameras_detected: List[str] = []

    class Config:
        from_attributes = True


class PersonUpdate(BaseModel):
    full_name: Optional[str] = None
    passport_number: Optional[str] = None
    pinfl: Optional[str] = None
    phone_number: Optional[str] = None
    notes: Optional[str] = None


class TrajectoryPoint(BaseModel):
    camera_id: int
    camera_name: str
    timestamp: datetime
    x: float
    y: float
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location: Optional[str] = None

    class Config:
        from_attributes = True


class SearchMatchResult(BaseModel):
    person: PersonResponse
    score: float
    trajectory: List[TrajectoryPoint]
    cameras_list: List[str]


class SearchTaskResponse(BaseModel):
    task_id: str
    status: str


class SearchResultResponse(BaseModel):
    task_id: str
    status: str
    result: Optional[List[SearchMatchResult]] = None
    error: Optional[str] = None


class StatsResponse(BaseModel):
    hour: str
    count: int


# ─── Yordamchi: rasm o'qish ───────────────────────────────────────────────────

def decode_image(contents: bytes) -> np.ndarray:
    img = None
    try:
        pil_img = PILImage.open(io.BytesIO(contents))
        pil_img = exif_transpose(pil_img)
        pil_img = pil_img.convert("RGB")
        img = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
    except Exception:
        pass

    if img is None:
        nparr = np.frombuffer(contents, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    return img


# ─── Yordamchi: vector cache ──────────────────────────────────────────────────

def rebuild_vector_cache(db: Session):
    global VECTOR_CACHE
    rows = db.query(Person.id, Person.appearance_vector) \
        .filter(Person.appearance_vector.isnot(None)) \
        .all()

    person_ids = []
    vectors = []
    for row in rows:
        try:
            vec = pickle.loads(row.appearance_vector)
            vec = np.array(vec, dtype=np.float32)
            person_ids.append(row.id)
            vectors.append(vec)
        except Exception:
            continue

    with VECTOR_CACHE_LOCK:
        VECTOR_CACHE["person_ids"] = person_ids
        VECTOR_CACHE["vectors"] = np.array(vectors, dtype=np.float32) if vectors else None
        VECTOR_CACHE["loaded"] = True


def ensure_vector_cache(db: Session):
    with VECTOR_CACHE_LOCK:
        is_loaded = VECTOR_CACHE["loaded"]
    if not is_loaded:
        rebuild_vector_cache(db)


def enhance_person_response(person: Person, db: Session) -> dict:
    person_dict = {
        "id": person.id,
        "external_id": person.external_id,
        "full_name": person.full_name,
        "passport_number": person.passport_number,
        "pinfl": person.pinfl,
        "phone_number": person.phone_number,
        "created_at": person.created_at,
        "thumbnail": person.thumbnail,
        "last_camera_id": person.last_camera_id,
        "is_registered": bool(person.full_name or person.pinfl or person.passport_number)
    }
    cameras = db.query(Camera.name) \
        .join(Trajectory, Trajectory.camera_id == Camera.id) \
        .filter(Trajectory.person_id == person.id) \
        .distinct() \
        .all()
    person_dict["cameras_detected"] = [c[0] for c in cameras]
    return person_dict


def cleanup_old_tasks():
    now = time.time()
    with SEARCH_TASKS_LOCK:
        expired = [k for k, v in SEARCH_TASKS.items() if now - v["created_at"] > TASK_TTL_SECONDS]
        for k in expired:
            del SEARCH_TASKS[k]


# ─── Background search ────────────────────────────────────────────────────────

def run_search_task(task_id: str, img: np.ndarray, threshold: float, limit: int, db: Session):
    try:
        query_vector = extractor.extract(img)

        if query_vector is None:
            with SEARCH_TASKS_LOCK:
                SEARCH_TASKS[task_id]["status"] = "error"
                SEARCH_TASKS[task_id]["error"] = "Rasmda yuz aniqlanmadi. Yuz aniq ko'rinadigan rasm yuklang."
            return

        query_vector = np.array(query_vector, dtype=np.float32)
        ensure_vector_cache(db)

        with VECTOR_CACHE_LOCK:
            person_ids = VECTOR_CACHE["person_ids"][:]
            cand_matrix = VECTOR_CACHE["vectors"]

        if cand_matrix is None or len(person_ids) == 0:
            with SEARCH_TASKS_LOCK:
                SEARCH_TASKS[task_id]["status"] = "done"
                SEARCH_TASKS[task_id]["result"] = []
            return

        scores = np.dot(cand_matrix, query_vector)
        matched_indices = np.where(scores >= threshold)[0]

        if len(matched_indices) == 0:
            with SEARCH_TASKS_LOCK:
                SEARCH_TASKS[task_id]["status"] = "done"
                SEARCH_TASKS[task_id]["result"] = []
            return

        sorted_indices = matched_indices[np.argsort(scores[matched_indices])[::-1]]
        top_indices = sorted_indices[:limit]
        top_person_ids = [person_ids[i] for i in top_indices]

        persons = db.query(Person).filter(Person.id.in_(top_person_ids)).all()
        person_map = {p.id: p for p in persons}

        traj_rows = db.query(
            Trajectory.person_id,
            Trajectory.camera_id,
            Trajectory.timestamp,
            Trajectory.x,
            Trajectory.y,
            Camera.name.label("camera_name"),
            Camera.latitude,
            Camera.longitude,
            Camera.location
        ).outerjoin(Camera, Trajectory.camera_id == Camera.id) \
         .filter(Trajectory.person_id.in_(top_person_ids)) \
         .order_by(Trajectory.person_id.asc(), Trajectory.timestamp.asc()) \
         .all()

        trajectory_map = {}
        cameras_map = {}
        for row in traj_rows:
            if row.person_id not in trajectory_map:
                trajectory_map[row.person_id] = []
                cameras_map[row.person_id] = []
            camera_name = row.camera_name if row.camera_name else f"Kamera #{row.camera_id}"
            trajectory_map[row.person_id].append({
                "camera_id": row.camera_id,
                "camera_name": camera_name,
                "timestamp": row.timestamp,
                "x": row.x,
                "y": row.y,
                "latitude": row.latitude,
                "longitude": row.longitude,
                "location": row.location if row.location else "Noma'lum"
            })
            if camera_name not in cameras_map[row.person_id]:
                cameras_map[row.person_id].append(camera_name)

        results = []
        for idx in top_indices:
            pid = person_ids[idx]
            person = person_map.get(pid)
            if not person:
                continue
            results.append({
                "person": {
                    "id": person.id,
                    "external_id": person.external_id,
                    "full_name": person.full_name,
                    "passport_number": person.passport_number,
                    "pinfl": person.pinfl,
                    "phone_number": person.phone_number,
                    "created_at": person.created_at,
                    "thumbnail": person.thumbnail,
                    "last_camera_id": person.last_camera_id,
                    "is_registered": bool(person.full_name or person.pinfl or person.passport_number),
                    "cameras_detected": cameras_map.get(person.id, [])
                },
                "score": round(float(scores[idx]), 3),
                "trajectory": trajectory_map.get(person.id, []),
                "cameras_list": cameras_map.get(person.id, [])
            })

        with SEARCH_TASKS_LOCK:
            SEARCH_TASKS[task_id]["status"] = "done"
            SEARCH_TASKS[task_id]["result"] = results

    except Exception as e:
        with SEARCH_TASKS_LOCK:
            SEARCH_TASKS[task_id]["status"] = "error"
            SEARCH_TASKS[task_id]["error"] = str(e)
    finally:
        db.close()


# ─── Endpointlar ──────────────────────────────────────────────────────────────

@router.get("/", response_model=List[PersonResponse])
def list_persons(
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Person).join(Trajectory, Trajectory.person_id == Person.id).distinct()
    if search:
        search_term = f"%{search}%"
        query = query.filter(
            (Person.full_name.ilike(search_term)) |
            (Person.pinfl.ilike(search_term)) |
            (Person.passport_number.ilike(search_term))
        )
    persons = query.order_by(Person.created_at.desc()).offset(skip).limit(limit).all()
    return [enhance_person_response(p, db) for p in persons]


@router.get("/stats/summary")
def get_persons_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total_unique = db.query(Person).count()
    now = datetime.utcnow() + timedelta(hours=settings.TIMEZONE_OFFSET)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    today_count = db.query(func.count(func.distinct(Trajectory.person_id))) \
        .filter(Trajectory.timestamp >= today_start).scalar()
    return {"total_unique_persons": total_unique, "today_unique_persons": today_count or 0}


@router.post("/search", response_model=SearchTaskResponse)
async def search_person_by_image(
    file: UploadFile = File(...),
    threshold: float = Form(0.85),
    limit: int = Form(5),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Rasm yuklash → darhol task_id qaytaradi.
    Background'da yunet bilan yuz qidiradi.
    Natijani GET /persons/search/result/{task_id} dan oling.
    """
    cleanup_old_tasks()

    contents = await file.read()
    img = decode_image(contents)
    if img is None:
        raise HTTPException(status_code=400, detail="Yaroqsiz rasm fayli. PNG, JPG, WebP formatlarini yuklang.")

    h, w = img.shape[:2]
    if max(h, w) > 1000:
        scale = 1000 / max(h, w)
        img = cv2.resize(img, (int(w * scale), int(h * scale)))

    task_id = str(uuid.uuid4())
    with SEARCH_TASKS_LOCK:
        SEARCH_TASKS[task_id] = {
            "status": "pending",
            "result": None,
            "error": None,
            "created_at": time.time()
        }

    # Alohida DB session — thread ichida ishlatiladi
    from app.database.base import SessionLocal
    bg_db = SessionLocal()

    thread = threading.Thread(
        target=run_search_task,
        args=(task_id, img, threshold, limit, bg_db),
        daemon=True
    )
    thread.start()

    return {"task_id": task_id, "status": "pending"}


@router.get("/search/result/{task_id}", response_model=SearchResultResponse)
def get_search_result(
    task_id: str,
    current_user: User = Depends(get_current_user),
):
    """
    status: 'pending' → hali ishlayapti, 1s dan keyin qayta so'rang
    status: 'done'    → result tayyor
    status: 'error'   → error xabarini ko'rsating
    """
    with SEARCH_TASKS_LOCK:
        task = SEARCH_TASKS.get(task_id)

    if not task:
        raise HTTPException(status_code=404, detail="Task topilmadi yoki muddati o'tgan (5 daqiqa)")

    return {
        "task_id": task_id,
        "status": task["status"],
        "result": task["result"],
        "error": task["error"]
    }


@router.get("/{person_id}", response_model=PersonResponse)
def get_person(
    person_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Shaxs topilmadi")
    return enhance_person_response(person, db)


@router.get("/{person_id}/history", response_model=List[TrajectoryPoint])
def get_person_history(
    person_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    results = db.query(
        Trajectory.camera_id,
        Trajectory.timestamp,
        Trajectory.x,
        Trajectory.y,
        Camera.name.label("camera_name"),
        Camera.latitude,
        Camera.longitude,
        Camera.location
    ).outerjoin(Camera, Trajectory.camera_id == Camera.id) \
     .filter(Trajectory.person_id == person_id) \
     .order_by(Trajectory.timestamp.asc()) \
     .all()

    return [
        {
            "camera_id": r.camera_id,
            "camera_name": r.camera_name if r.camera_name else f"Kamera #{r.camera_id}",
            "timestamp": r.timestamp,
            "x": r.x,
            "y": r.y,
            "latitude": r.latitude,
            "longitude": r.longitude,
            "location": r.location if r.location else "Noma'lum"
        }
        for r in results
    ]


@router.post("/add", response_model=PersonResponse)
async def add_person_manually(
    file: UploadFile = File(...),
    full_name: str = Form(...),
    passport_number: Optional[str] = Form(None),
    pinfl: Optional[str] = Form(None),
    phone_number: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    contents = await file.read()
    img = decode_image(contents)
    if img is None:
        raise HTTPException(status_code=400, detail="Yaroqsiz rasm fayli.")

    vector = extractor.extract(img)
    if vector is None:
        raise HTTPException(
            status_code=400,
            detail="Rasmda yuz aniqlanmadi (yoki yuz juda kichik). Yuz aniq ko'rinadigan boshqa rasm yuklang."
        )

    ensure_vector_cache(db)
    with VECTOR_CACHE_LOCK:
        cand_matrix = VECTOR_CACHE["vectors"]

    if cand_matrix is not None and len(cand_matrix) > 0:
        vector_np = np.array(vector, dtype=np.float32)
        scores = np.dot(cand_matrix, vector_np)
        best_idx = np.argmax(scores)
        if scores[best_idx] >= 0.90:
            raise HTTPException(status_code=400, detail="Bu yuzga ega bo'lgan shaxs allaqachon bazada mavjud!")

    now = datetime.utcnow() + timedelta(hours=settings.TIMEZONE_OFFSET)

    thumbnail_b64 = None
    try:
        h, w = img.shape[:2]
        img_for_thumb = img.copy()
        if max(h, w) > 400:
            scale = 400 / max(h, w)
            img_for_thumb = cv2.resize(img_for_thumb, (int(w * scale), int(h * scale)))
        _, buffer = cv2.imencode('.jpg', img_for_thumb, [cv2.IMWRITE_JPEG_QUALITY, 80])
        thumbnail_b64 = base64.b64encode(buffer).decode('utf-8')
    except Exception:
        pass

    person = Person(
        external_id=f"manual_{now.strftime('%Y%m%d%H%M%S')}_{random.randint(1000, 9999)}",
        appearance_vector=pickle.dumps(vector),
        thumbnail=thumbnail_b64,
        created_at=now,
        full_name=full_name,
        passport_number=passport_number,
        pinfl=pinfl,
        phone_number=phone_number
    )

    try:
        db.add(person)
        db.commit()
        db.refresh(person)
        rebuild_vector_cache(db)
    except Exception:
        db.rollback()
        raise HTTPException(status_code=400, detail="Saqlashda xatolik. Pasport yoki PINFL takrorlangan bo'lishi mumkin.")

    return enhance_person_response(person, db)


@router.put("/{person_id}", response_model=PersonResponse)
def update_person(
    person_id: int,
    person_data: PersonUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Shaxs topilmadi")

    update_data = person_data.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(person, key, value)

    try:
        db.commit()
        db.refresh(person)
    except Exception:
        db.rollback()
        raise HTTPException(status_code=400, detail="Ma'lumotni yangilashda xatolik")

    return enhance_person_response(person, db)


@router.delete("/{person_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_person(
    person_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Shaxs topilmadi")
    db.delete(person)
    db.commit()
    rebuild_vector_cache(db)


@router.get("/stats/activity", response_model=List[StatsResponse])
def get_activity_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    since = datetime.utcnow() + timedelta(hours=settings.TIMEZONE_OFFSET) - timedelta(hours=24)
    stats = db.query(
        func.strftime('%H:00', Trajectory.timestamp).label('hour'),
        func.count(Trajectory.id).label('count')
    ).filter(Trajectory.timestamp >= since).group_by('hour').all()
    return [{"hour": s.hour, "count": s.count} for s in stats]