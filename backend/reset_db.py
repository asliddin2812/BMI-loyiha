from app.database.base import Base, engine
from app.database.models import User, Camera, Person, Trajectory
from sqlalchemy import text

def reset_database():
    print("Ma'lumotlar bazasi tozalanmoqda...")
    
    # Barcha jadvallarni o'chirish (Drop)
    Base.metadata.drop_all(bind=engine)
    
    # Jadvallarni qayta yaratish
    Base.metadata.create_all(bind=engine)
    
    print("Baza muvaffaqiyatli tozalandi va qayta yaratildi.")

if __name__ == "__main__":
    try:
        reset_database()
    except Exception as e:
        # Ba'zida fayl band bo'lsa, ichidagi ma'lumotlarni o'chirishga harakat qilamiz
        print(f"Drop error: {e}. Trying to delete contents only...")
        with engine.connect() as conn:
            conn.execute(text("DELETE FROM trajectories"))
            conn.execute(text("DELETE FROM persons"))
            conn.execute(text("DELETE FROM cameras"))
            conn.execute(text("DELETE FROM users"))
            conn.commit()
        print("Ma'lumotlar o'chirildi.")
