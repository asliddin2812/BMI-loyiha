import sys
import os
sys.path.append(os.getcwd())

from app.database.base import SessionLocal
from app.database.models import User, UserRole, UserStatus
from app.core.security import get_password_hash

def seed_admin():
    db = SessionLocal()
    email = "admin@example.com"
    if not db.query(User).filter(User.email == email).first():
        admin = User(
            email=email,
            full_name="System Admin",
            password_hash=get_password_hash("admin123"),
            role=UserRole.admin,
            status=UserStatus.active,
            is_active=True,
            email_verified=True
        )
        db.add(admin)
        db.commit()
        print(f"Admin user created: {email} / admin123")
    else:
        print(f"Admin user {email} already exists.")
    db.close()

if __name__ == "__main__":
    seed_admin()
