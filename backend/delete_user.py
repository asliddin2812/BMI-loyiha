import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.database.models import User

# Ma'lumotlar bazasi URL'si (tracking.db sizning backend papkangizda deb faraz qilamiz)
db_url = "sqlite:///./tracking.db"

def delete_specific_user(email_to_delete: str):
    print(f"Baza ulanmoqda: {db_url}")
    try:
        engine = create_engine(db_url)
        SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
        db = SessionLocal()
        
        user = db.query(User).filter(User.email == email_to_delete).first()
        
        if user:
            print(f"Foydalanuvchi topildi: {user.email} (ID: {user.id})")
            db.delete(user)
            db.commit()
            print(f"Muvaffaqiyatli: {email_to_delete} bazadan o'chirildi!")
        else:
            print(f"Diqqat: {email_to_delete} bazada topilmadi. Balki avvalroq o'chirilgan yoki umuman bo'lmagan.")
            
    except Exception as e:
        print(f"Xatolik yuz berdi: {e}")
    finally:
        if 'db' in locals():
            db.close()

if __name__ == "__main__":
    # O'chirilishi kerak bo'lgan aniq email
    target_email = "mamatovasliddin381@gmail.com"
    print(f"--- Skript ishga tushdi. Maqsad: {target_email} ni o'chirish ---")
    delete_specific_user(target_email)
