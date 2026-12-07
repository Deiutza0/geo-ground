"""Seeds the initial parcels when the application starts with an empty database."""

from sqlalchemy import select, text

from app.db.session import SessionLocal, engine
from app.models.spatial import MonitoredSite

# Arbitrary constant identifying the seeding lock in PostgreSQL.
SEED_LOCK_ID = 7203401


def seed_if_empty() -> int:
    """
    Insert the built-in Romanian hubs only if there are no monitored sites.
    The advisory lock stops two instances starting together from both seeding;
    PostgreSQL releases it when the surrounding transaction ends.
    :return: number of sites created (0 when data exists or another instance is seeding)
    """
    with engine.begin() as lock_conn:
        acquired = lock_conn.execute(
            text("SELECT pg_try_advisory_xact_lock(:id)"), {"id": SEED_LOCK_ID}
        ).scalar()
        if not acquired:
            return 0

        with SessionLocal() as db:
            if db.scalars(select(MonitoredSite.id).limit(1)).first() is not None:
                return 0

        # Imported here so the seeding script is loaded only when it is needed.
        from scripts.seed_romania_hubs import seed_romania_hubs

        return seed_romania_hubs(use_live_gee=False)
