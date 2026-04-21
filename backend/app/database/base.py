from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from app.core.config import settings

# Ma'lumotlar bazasi ulanishi
engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False},  # SQLite uchun zarur
    echo=False,  # SQL so'rovlarini logga chiqarish (debug uchun True)
)

# Session fabrikasi
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


# Zamonaviy SQLAlchemy 2.x uslubi
class Base(DeclarativeBase):
    pass


def get_db():
    """
    FastAPI Dependency Injection uchun DB sessiyasi.
    Har bir request uchun yangi sessiya ochiladi va yopiladi.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()