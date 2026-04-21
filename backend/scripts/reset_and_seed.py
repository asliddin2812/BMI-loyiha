import sys
import os
sys.path.append(os.getcwd())

from app.database.base import Base, engine, SessionLocal
from app.database.models import User, Camera, Person, Trajectory, UserRole, UserStatus
from app.core.security import get_password_hash

def reset_and_seed():
    print("Dropping all tables...")
    Base.metadata.drop_all(bind=engine)
    print("Creating all tables...")
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        print("Seeding admin user...")
        admin = User(
            email="admin@example.com",
            full_name="Administrator",
            password_hash=get_password_hash("admin123"),
            is_active=True,
            role=UserRole.admin,
            status=UserStatus.active,
            email_verified=True
        )
        db.add(admin)
        
        print("Seeding demo camera...")
        cam = Camera(
            name="Demo Camera",
            url="0", # Primary webcam
            latitude=41.2995,
            longitude=69.2401
        )
        db.add(cam)
        
        db.commit()
        print("Database reset and seeded successfully.")
    except Exception as e:
        db.rollback()
        import traceback
        print(f"Error during seeding: {e}")
        traceback.print_exc()
    finally:
        db.close()

if __name__ == "__main__":
    reset_and_seed()
