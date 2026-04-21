from sqlalchemy import text
from app.database.base import engine
from app.database.models import Person, Trajectory, Camera
from app.utils.logger import get_logger

logger = get_logger(__name__)

def clear_recorded_data():
    """
    Faqat yozib olingan shaxslar va ularning trayektoriyasini tozalaydi.
    FOYDALANUVCHILAR (Users) va KAMERALAR (Cameras) o'chirilmaydi.
    """
    print("Yozib olingan shaxslar va trayektoriya ma'lumotlari o'chirilmoqda...")
    
    try:
        with engine.connect() as conn:
            # Trayektoriyalarni o'chirish (Foreign key bo'lgani uchun birinchi shu o'chiriladi)
            conn.execute(text("DELETE FROM trajectories"))
            
            # Shaxslarni o'chirish
            conn.execute(text("DELETE FROM persons"))
            
            # Agar SQLite bo'lsa, ID (Auto-increment) larni nolga tushirish (Majburiy emas, lekin yaxshi)
            try:
                conn.execute(text("DELETE FROM sqlite_sequence WHERE name='trajectories'"))
                conn.execute(text("DELETE FROM sqlite_sequence WHERE name='persons'"))
            except:
                pass
                
            conn.commit()
            print("Muvaffaqiyatli: Shaxslar va harakatlar tarixi tozalandi.")
            print("Eslatma: Foydalanuvchilar va kameralar o'z joyida qoldi.")
            
    except Exception as e:
        print(f"Xatolik: {e}")

if __name__ == "__main__":
    clear_recorded_data()
