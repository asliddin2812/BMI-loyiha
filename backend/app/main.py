from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.database.base import Base, engine
from app.api import auth, cameras, persons, streams
from app.worker import stop_all_workers
from app.utils.logger import get_logger

logger = get_logger(__name__)


# ─── Lifespan: server ishga tushganda va yopilganda ──────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ishga tushganda
    logger.info(f"{settings.PROJECT_NAME} v{settings.VERSION} ishga tushmoqda...")
    Base.metadata.create_all(bind=engine)
    logger.info("Ma'lumotlar bazasi tayyor.")
    yield
    # Yopilganda
    logger.info("Server yopilmoqda — barcha strimlar to'xtatiladi...")
    stop_all_workers()
    logger.info("Server to'xtatildi.")


# ─── FastAPI ilovasi ──────────────────────────────────────────────────────────

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Ko'p kamerali shaxslarni kuzatish tizimi (YOLOv8 + Face Recognition)",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)


# ─── Middleware ───────────────────────────────────────────────────────────────

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Routerlar ────────────────────────────────────────────────────────────────

app.include_router(auth.router)
app.include_router(cameras.router)
app.include_router(persons.router)
app.include_router(streams.router)


# ─── Asosiy endpoint ─────────────────────────────────────────────────────────

@app.get("/", tags=["Health"])
def health_check():
    """Server holati va versiyasini qaytaradi."""
    return {
        "status": "online",
        "project": settings.PROJECT_NAME,
        "version": settings.VERSION,
    }