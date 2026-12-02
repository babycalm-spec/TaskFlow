import os
from dotenv import load_dotenv
from sqlalchemy import create_engine, text, inspect
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./taskflow.db")

if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

if "supabase" in DATABASE_URL and "sslmode" not in DATABASE_URL:
    DATABASE_URL += "?sslmode=require"

connect_args = {"check_same_thread": False} if "sqlite" in DATABASE_URL else {}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
    pool_recycle=300,
    pool_size=5,
    max_overflow=10,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def run_migrations():
    """
    Add new columns to existing tables without Alembic.
    Safe to run on every startup — skips columns that already exist.
    """
    is_sqlite = "sqlite" in DATABASE_URL
    inspector = inspect(engine)

    # Only migrate if the users table already exists
    if "users" not in inspector.get_table_names():
        return

    existing = {col["name"] for col in inspector.get_columns("users")}

    new_columns = {
        "bio":       "TEXT",
        "city":      "VARCHAR(100)",
        "country":   "VARCHAR(100)",
        "timezone":  "VARCHAR(60)",
        "latitude":  "FLOAT" if is_sqlite else "DOUBLE PRECISION",
        "longitude": "FLOAT" if is_sqlite else "DOUBLE PRECISION",
    }

    with engine.begin() as conn:
        for col, col_type in new_columns.items():
            if col not in existing:
                conn.execute(text(f'ALTER TABLE users ADD COLUMN {col} {col_type}'))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()