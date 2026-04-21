import os
import shutil
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.database.base import get_db
from app.database.models import Camera, User
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/cameras", tags=["Cameras"])


# ─── Sxemalar ─────────────────────────────────────────────────────────────────

class CameraCreate(BaseModel):
    name: str
    url: str  # RTSP URL yoki "0", "1" (webcam indeksi)
    latitude: float | None = None
    longitude: float | None = None
    location: str | None = None


class CameraUpdate(BaseModel):
    name: str | None = None
    url: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    location: str | None = None


class CameraResponse(BaseModel):
    id: int
    name: str
    url: str
    latitude: float | None = None
    longitude: float | None = None
    location: str | None = None

    class Config:
        from_attributes = True


# ─── Endpointlar ──────────────────────────────────────────────────────────────

@router.get("/", response_model=list[CameraResponse])
def list_cameras(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Barcha kameralar ro'yxatini qaytaradi."""
    return db.query(Camera).all()


@router.get("/{camera_id}", response_model=CameraResponse)
def get_camera(
    camera_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """ID bo'yicha bitta kamera ma'lumotini qaytaradi."""
    camera = db.query(Camera).filter(Camera.id == camera_id).first()
    if not camera:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Kamera {camera_id} topilmadi",
        )
    return camera


@router.post("/", response_model=CameraResponse)
def create_camera(
    data: CameraCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Yangi kamera qo'shadi."""
    camera = Camera(
        name=data.name, 
        url=data.url,
        latitude=data.latitude,
        longitude=data.longitude,
        location=data.location
    )
    db.add(camera)
    db.commit()
    db.refresh(camera)
    return camera


@router.patch("/{camera_id}", response_model=CameraResponse)
def update_camera(
    camera_id: int,
    data: CameraUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Kamera nom yoki URL sini yangilaydi."""
    camera = db.query(Camera).filter(Camera.id == camera_id).first()
    if not camera:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Kamera {camera_id} topilmadi",
        )
    if data.name is not None:
        camera.name = data.name
    if data.url is not None:
        camera.url = data.url
    if data.latitude is not None:
        camera.latitude = data.latitude
    if data.longitude is not None:
        camera.longitude = data.longitude
    if data.location is not None:
        camera.location = data.location
    db.commit()
    db.refresh(camera)
    return camera


@router.delete("/{camera_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_camera(
    camera_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Kamerani bazadan o'chiradi."""
    camera = db.query(Camera).filter(Camera.id == camera_id).first()
    if not camera:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Kamera {camera_id} topilmadi",
        )
    db.delete(camera)
    db.commit()


@router.post("/upload", response_model=dict)
async def upload_video(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """
    Kamera oqimi o'rniga videofayl yuklash imkoniyati.
    Yaroqli formatlar: mp4, avi, mov, mkv.
    Fayl backend/uploads papkasiga saqlanadi va bevosita to'liq yo'li qaytariladi.
    """
    allowed_extensions = {".mp4", ".avi", ".mov", ".mkv"}
    ext = os.path.splitext(file.filename)[1].lower()
    
    if ext not in allowed_extensions:
        raise HTTPException(status_code=400, detail="Faqat video fayllar (mp4, avi, mov, mkv) ruxsat etilgan.")

    upload_dir = os.path.join(os.getcwd(), "uploads")
    os.makedirs(upload_dir, exist_ok=True)

    file_path = os.path.join(upload_dir, file.filename)
    
    # Faylni saqlash
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return {"url": file_path, "message": "Video muvaffaqiyatli yuklandi."}
