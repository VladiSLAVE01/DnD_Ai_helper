# db.py
from datetime import datetime, timedelta, timezone
import os
import random
import hashlib
import hmac
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    create_engine,
)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./dnd_app.db")

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    verification_code = Column(String(6), nullable=True)
    code_expires_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    heroes = relationship("HeroRecord", back_populates="owner", cascade="all, delete-orphan")


class HeroRecord(Base):
    __tablename__ = "heroes"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)

    race = Column(String(100), nullable=False)
    class_name = Column(String(100), nullable=False)

    str_stat = Column(Integer, nullable=False)
    dex_stat = Column(Integer, nullable=False)
    con_stat = Column(Integer, nullable=False)
    int_stat = Column(Integer, nullable=False)
    wis_stat = Column(Integer, nullable=False)
    cha_stat = Column(Integer, nullable=False)
    ac = Column(Integer, nullable=False)
    max_hp = Column(Integer, nullable=False)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    owner = relationship("User", back_populates="heroes")

    def to_hero_dict(self) -> dict:
        return {
            "id": self.id,
            "Раса": self.race,
            "Класс": self.class_name,
            "Сил": self.str_stat,
            "Лов": self.dex_stat,
            "Тел": self.con_stat,
            "Инт": self.int_stat,
            "Муд": self.wis_stat,
            "Хар": self.cha_stat,
            "КД": self.ac,
            "МаксХП": self.max_hp,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


def init_db() -> None:
    Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def generate_six_digit_code() -> str:
    return f"{random.randint(0, 999999):06d}"


def code_expiry(minutes: int = 15) -> datetime:
    return datetime.now(timezone.utc) + timedelta(minutes=minutes)


# Простой встроенный хешер на PBKDF2-HMAC-SHA256 (не требует доп. зависимостей вроде passlib/bcrypt).
# Для продакшена можно заменить на argon2 / bcrypt.
def hash_password(password: str) -> str:
    salt = os.urandom(16).hex()
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return hmac.compare_digest(dk.hex(), expected_hex)