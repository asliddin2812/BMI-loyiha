import string
import secrets
import smtplib
import pickle # placeholder for potentially needed pickle
from email.mime.text import MIMEText
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status, Form
from sqlalchemy.orm import Session

from app.api.schemas.user import (
    Token, RegistrationResponse,
    PasswordReset, PasswordResetConfirm, EmailVerification,
    PasswordChange, UserUpdate, UserProfile, UserLogin
)
from app.database.models import User, UserRole, UserStatus
from app.core.security import get_password_hash, verify_password, create_access_token
from app.database.base import get_db
from app.core.config import settings
from app.utils.dependencies import get_current_user, admin_required
from app.utils.logger import get_logger
from fastapi.security import OAuth2PasswordRequestForm

logger = get_logger(__name__)
router = APIRouter(prefix="/auth", tags=["Autentifikatsiya"])


@router.post("/register", response_model=RegistrationResponse)
def register_user(
    email: str = Form(...),
    full_name: str = Form(...),
    password: str = Form(...),
    db: Session = Depends(get_db)
):
    try:
        logger.info(f"Yangi foydalanuvchi ro'yxatdan o'tmoqda: {email}")
        if db.query(User).filter(User.email == email).first():
            logger.warning(f"Registration failed: Email already exists - {email}")
            raise HTTPException(status_code=400, detail="Email allaqachon mavjud")

        token = secrets.token_urlsafe(32)
        expires = datetime.now(timezone.utc) + timedelta(hours=24)

        total_users = db.query(User).count()
        user_role = UserRole.admin if total_users == 0 else UserRole.user
        user_status = UserStatus.active 
        is_active = True 
        email_verified = True

        user = User(
            email=email,
            full_name=full_name,
            password_hash=get_password_hash(password),
            role=user_role,
            status=user_status,
            is_active=is_active,
            email_verified=email_verified,
            email_verification_token=token,
            email_verification_expires=expires
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        return RegistrationResponse(
            user_id=user.id,
            email=user.email,
            verification_required=not email_verified
        )
    except Exception as e:
        logger.error(f"Ro'yxatdan o'tishda kutilmagan xatolik: {e}", exc_info=True)
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail="Serverda kutilmagan xatolik yuz berdi")


@router.post("/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email yoki parol noto‘g‘ri")

    now = datetime.now(timezone.utc)
    if user.locked_until and user.locked_until > now:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Hisobingiz vaqtincha bloklangan")
    if user.status == UserStatus.suspended:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Hisobingiz bloklangan")

    user.login_attempts = 0
    user.last_login = now
    user.locked_until = None
    db.commit()

    token = create_access_token(data={
        "sub": user.email,
        "user_id": user.id,
        "role": user.role
    })

    expires_in = settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60 if hasattr(settings, "ACCESS_TOKEN_EXPIRE_MINUTES") else 3600

    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": expires_in
    }

@router.post("/forgot-password")
def forgot_password(data: PasswordReset, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        return {"message": "Agar email mavjud bo‘lsa, tiklash havolasi yuborildi"}

    reset_token = secrets.token_urlsafe(32)
    reset_expires = datetime.now(timezone.utc) + timedelta(hours=1)

    user.password_reset_token = reset_token
    user.password_reset_expires = reset_expires
    db.commit()

    reset_link = f"http://localhost:3000/reset-password?token={reset_token}"

    try:
        msg = MIMEText(f"Parolingizni tiklash uchun ushbu havolani bosing:\n\n{reset_link}\n\nHavola 1 soat amal qiladi.")
        msg['Subject'] = "Parolni tiklash havolasi"
        msg['From'] = settings.EMAIL_ADDRESS
        msg['To'] = user.email

        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
            server.login(settings.EMAIL_ADDRESS, settings.EMAIL_PASSWORD)
            server.send_message(msg)
    except Exception as e:
        logger.error(f"E-mail yuborishda xatolik: {e}")
        logger.info(f"TEST: {user.email} uchun reset link: {reset_link}")

    return {"message": "Agar email mavjud bo‘lsa, tiklash havolasi yuborildi"}

@router.get("/profile", response_model=UserProfile)
def get_profile(current_user: User = Depends(get_current_user)):
    return current_user

@router.put("/profile", response_model=UserProfile)
def update_profile(
    data: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if data.phone_number and data.phone_number != current_user.phone_number:
        if db.query(User).filter(User.phone_number == data.phone_number).first():
            raise HTTPException(status_code=400, detail="Telefon raqam allaqachon mavjud")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(current_user, field, value)

    db.commit()
    db.refresh(current_user)
    return current_user