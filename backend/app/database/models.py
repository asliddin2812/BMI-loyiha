import datetime
from enum import Enum as PyEnum
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, LargeBinary, Boolean, Enum
from sqlalchemy.orm import relationship
from app.core.config import settings
from .base import Base

def get_uzt_now():
    return datetime.datetime.utcnow() + datetime.timedelta(hours=settings.TIMEZONE_OFFSET)

class UserRole(str, PyEnum):
    admin = "admin"
    user = "user"

class UserStatus(str, PyEnum):
    active = "active"
    pending = "pending"
    suspended = "suspended"

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    full_name = Column(String, nullable=True)
    phone_number = Column(String, unique=True, index=True, nullable=True)
    password_hash = Column(String, nullable=False)
    gender = Column(String, nullable=True)
    role = Column(Enum(UserRole), default=UserRole.user)
    status = Column(Enum(UserStatus), default=UserStatus.pending)
    is_active = Column(Boolean, default=False)
    
    # Verification and Reset
    email_verified = Column(Boolean, default=False)
    email_verified_at = Column(DateTime, nullable=True)
    email_verification_token = Column(String, nullable=True)
    email_verification_expires = Column(DateTime, nullable=True)
    
    password_reset_token = Column(String, nullable=True)
    password_reset_expires = Column(DateTime, nullable=True)
    
    # Login Tracking
    last_login = Column(DateTime, nullable=True)
    login_attempts = Column(Integer, default=0)
    locked_until = Column(DateTime, nullable=True)
    
    created_at = Column(DateTime, default=get_uzt_now)

    def __repr__(self):
        return f"<User id={self.id} email={self.email} role={self.role}>"


class Camera(Base):
    __tablename__ = "cameras"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    url = Column(String, nullable=False)  # RTSP URL yoki webcam indeksi ("0", "1", ...)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    location = Column(String, nullable=True)  # Masalan: "TATU unversiteti eshik kamerasi"
    created_at = Column(DateTime, default=get_uzt_now)

    # Bog'lanishlar
    trajectories = relationship("Trajectory", back_populates="camera", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Camera id={self.id} name={self.name}>"


class Person(Base):
    __tablename__ = "persons"

    id = Column(Integer, primary_key=True, index=True)
    external_id = Column(String, unique=True, index=True, nullable=False)  # Tracker ID yoki ReID kodi
    
    # Yangi ma'lumotlar
    full_name = Column(String, nullable=True)
    passport_number = Column(String, unique=True, index=True, nullable=True)
    pinfl = Column(String, unique=True, index=True, nullable=True)
    phone_number = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    
    appearance_vector = Column(LargeBinary, nullable=True)  # Embedding vektori (bytes)
    thumbnail = Column(String, nullable=True)  # Base64 thumbnail rasm
    last_camera_id = Column(Integer, nullable=True) # Oxirgi ko'rilgan kamera
    created_at = Column(DateTime, default=get_uzt_now)

    # Bog'lanishlar
    trajectories = relationship("Trajectory", back_populates="person", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Person id={self.id} external_id={self.external_id}>"


class Trajectory(Base):
    __tablename__ = "trajectories"

    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(Integer, ForeignKey("persons.id"), nullable=False, index=True)
    camera_id = Column(Integer, ForeignKey("cameras.id"), nullable=False, index=True)
    x = Column(Float, nullable=False)
    y = Column(Float, nullable=False)
    timestamp = Column(DateTime, default=get_uzt_now, index=True)

    # Bog'lanishlar
    person = relationship("Person", back_populates="trajectories")
    camera = relationship("Camera", back_populates="trajectories")

    def __repr__(self):
        return f"<Trajectory id={self.id} person_id={self.person_id} camera_id={self.camera_id} x={self.x} y={self.y}>"