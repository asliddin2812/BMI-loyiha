from fastapi import APIRouter, BackgroundTasks, Depends
from app.video.manager import StreamManager

router = APIRouter(prefix="/streams", tags=["Streams"])
manager = StreamManager()

@router.post("/start")
async def start_stream(camera_id: int, url: str, bt: BackgroundTasks):
    bt.add_task(manager.run_stream, camera_id, url)
    return {"message": f"Stream {camera_id} started"}