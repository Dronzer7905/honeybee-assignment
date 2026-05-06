from sqlalchemy.orm import Session
from database import SessionLocal, engine
import models
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def create_admin():
    db = SessionLocal()
    # Create tables if they don't exist
    models.Base.metadata.create_all(bind=engine)
    
    username = "admin"
    password = "honeybee2026"
    
    # Check if user exists
    exists = db.query(models.User).filter(models.User.username == username).first()
    if exists:
        print(f"User {username} already exists.")
        return

    hashed_pwd = pwd_context.hash(password)
    new_user = models.User(username=username, hashed_password=hashed_pwd)
    
    db.add(new_user)
    db.commit()
    print(f"Admin user created successfully!")
    print(f"Username: {username}")
    print(f"Password: {password}")
    db.close()

if __name__ == "__main__":
    create_admin()
