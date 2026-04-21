import os
import json
from pydantic_settings import BaseSettings
from pydantic import field_validator
from typing import Union, Any, List


class Settings(BaseSettings):
    # Loyiha nomi
    PROJECT_NAME: str = "Multi-Cam Tracking System"
    VERSION: str = "1.0.0"
    DEBUG: bool = False

    # Ma'lumotlar bazasi
    DATABASE_URL: str = "sqlite:///./tracking.db"

    # YOLOv8 model fayli
    YOLO_MODEL_PATH: str = "yolov8n.pt"

    # Video tahlil
    FRAME_SKIP: int = 5  # Har necha kadrda bir marta tahlil qilish
    TIMEZONE_OFFSET: int = 5  # O'zbekiston uchun UTC+5

    # JWT xavfsizlik
    SECRET_KEY: str = "change-this-secret-key-in-production-min-32-chars"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 soat

    # Email sozlamalari
    EMAIL_ADDRESS: str = "example@gmail.com"
    EMAIL_PASSWORD: str = "your-app-password"

    # CORS — ruxsat etilgan manzillar
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "http://127.0.0.1:5173",
    ]

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, list[str]]) -> list[str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",")]
        elif isinstance(v, str) and v.startswith("["):
            try:
                return json.loads(v)
            except json.JSONDecodeError:
                return []
        elif isinstance(v, list):
            return v
        raise ValueError(v)

    class Config:
        env_file = ".env"          # .env fayldan o'qish
        env_file_encoding = "utf-8"
        case_sensitive = False     # DATABASE_URL yoki database_url — ikkalasi ishlaydi


settings = Settings()