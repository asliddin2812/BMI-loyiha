import sqlite3
import os

db_path = "C:/Users/Asliddin/Desktop/BMI nusxa/backend/tracking.db"

def upgrade_db():
    print(f"Connecting to database: {db_path}")
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    try:
        # Check if the columns exist in the persons table
        cursor.execute("PRAGMA table_info(persons)")
        columns = [info[1] for info in cursor.fetchall()]
        
        # List of columns to add
        columns_to_add = [
            ("full_name", "VARCHAR"),
            ("passport_number", "VARCHAR"),
            ("pinfl", "VARCHAR"),
            ("phone_number", "VARCHAR"),
            ("notes", "VARCHAR")
        ]

        for col_name, col_type in columns_to_add:
            if col_name not in columns:
                print(f"Adding column '{col_name}' to 'persons' table...")
                cursor.execute(f"ALTER TABLE persons ADD COLUMN {col_name} {col_type}")
                print(f"Successfully added column: {col_name}")
            else:
                print(f"Column '{col_name}' already exists.")

        # Create indices for unique columns
        try:
            cursor.execute("CREATE UNIQUE INDEX ix_persons_passport_number ON persons (passport_number)")
            print("Created index: ix_persons_passport_number")
        except sqlite3.OperationalError:
            pass # Index might already exist

        try:
            cursor.execute("CREATE UNIQUE INDEX ix_persons_pinfl ON persons (pinfl)")
            print("Created index: ix_persons_pinfl")
        except sqlite3.OperationalError:
            pass # Index might already exist
            
        conn.commit()
        print("\nDatabase upgrade completed successfully!")
        
    except Exception as e:
        print(f"An error occurred: {e}")
        conn.rollback()
    finally:
        conn.close()

if __name__ == "__main__":
    upgrade_db()
