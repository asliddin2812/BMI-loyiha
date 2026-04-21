import asyncio
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from app.worker import start_stream_worker, stop_stream_worker, get_active_workers
from app.video.frame_store import frame_store
from app.database.models import User
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/streams", tags=["Streams"])


@router.post("/start", status_code=status.HTTP_200_OK)
async def start_stream(
    camera_id: int,
    url: str,
    current_user: User = Depends(get_current_user),
):
    """Kamera strimini alohida thread da ishga tushuradi."""
    ok = start_stream_worker(camera_id, url)
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Kamera {camera_id} allaqachon faol",
        )
    return {"message": f"Stream {camera_id} boshlandi", "url": url}


@router.post("/stop", status_code=status.HTTP_200_OK)
async def stop_stream(
    camera_id: int,
    current_user: User = Depends(get_current_user),
):
    """Kamera strimini to'xtatadi."""
    ok = stop_stream_worker(camera_id)
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Kamera {camera_id} faol emas",
        )
    return {"message": f"Stream {camera_id} to'xtatildi"}


@router.get("/active")
async def active_streams(
    current_user: User = Depends(get_current_user),
):
    """Hozir ishlayotgan strimlar ro'yxatini qaytaradi."""
    return {"streams": get_active_workers()}


async def generate_frames(camera_id: int):
    """Kameralardan kelayotgan JPEG kadrlarni MJPEG formatida uzatuvchi generator."""
    while True:
        frame_bytes = frame_store.get_frame(camera_id)
        if frame_bytes:
            yield (b'--frame\r\n'
                   b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')
            await asyncio.sleep(0.04)  # ~25 fps limit
        else:
            await asyncio.sleep(0.1)  # Kadr bo'lmasa kutish

@router.get("/{camera_id}/feed")
async def video_feed(camera_id: int):
    """
    Real vaqtda videoni frontendga uzatadi.
    Token tekshiruvi olib tashlandi - hamma ko'rishi mumkin.
    """
    return StreamingResponse(
        generate_frames(camera_id), 
        media_type="multipart/x-mixed-replace; boundary=frame"
    )
