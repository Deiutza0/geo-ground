from collections.abc import Generator
from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

class Base(DeclarativeBase):
    pass

settings = get_settings()

engine = create_engine(
    settings.DATABASE_URL,
    echo=settings.DB_ECHO,
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=5,
    pool_recycle=300,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

NEW_ALERT_COLUMNS = {
    "change_duration_days": "INTEGER",
    "confirmed_by_radar": "BOOLEAN",
    "winter_uncertain": "BOOLEAN",
}


def add_missing_columns() -> None:
    """
    Adds columns that were added to the models after a database was first created.
    create_all only creates missing tables, it does not add columns to existing ones.
    Safe to run many times: IF NOT EXISTS skips columns that are already there.
    """
    with engine.begin() as conn:
        table_exists = conn.execute(text("SELECT to_regclass('site_alerts')")).scalar()
        if table_exists is None:
            return
        for name, sql_type in NEW_ALERT_COLUMNS.items():
            conn.execute(text(f"ALTER TABLE site_alerts ADD COLUMN IF NOT EXISTS {name} {sql_type}"))

def init_db() -> None:
    """Ensure PostGIS extension is active and create tables if missing."""
    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis;"))
    # Import models so metadata registers all tables
    from app.models import spatial  # noqa: F401
    Base.metadata.create_all(bind=engine)
    add_missing_columns()

def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency providing a transactional DB db."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()