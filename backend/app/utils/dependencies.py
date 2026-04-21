from fastapi import Depends, HTTPException, status, Query
from app.core.security import decode_token
from app.database.models import User, UserRole
from app.database.base import get_db
from sqlalchemy.orm import Session
from typing import Optional
from fastapi.security import OAuth2PasswordBearer

oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)

async def get_current_user(
    db: Session = Depends(get_db),
    token_from_header: Optional[str] = Depends(oauth2_scheme_optional),
    token_from_query: Optional[str] = Query(None, alias="token")
) -> User:
    token = token_from_header or token_from_query
    
    if not token:
         raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token topilmadi",
        )
    
    payload = decode_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token noto'g'ri yoki muddati tugagan",
        )
    username = payload.get("sub")

    if not username:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token noto'g'ri",
        )

    user = db.query(User).filter(User.email == username).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Foydalanuvchi topilmadi",
        )
    return user

async def admin_required(current_user: User = Depends(get_current_user)):
    if current_user.role != UserRole.admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Ushbu amal uchun administrator huquqlari talab qilinadi",
        )
    return current_user
