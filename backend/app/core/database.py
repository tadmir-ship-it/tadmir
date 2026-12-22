from collections.abc import Iterator
from functools import lru_cache

from sqlalchemy import URL, create_engine
from sqlalchemy.orm import Session, sessionmaker

from .config import DatabaseConfig, load_config


def database_url(database: DatabaseConfig) -> URL:
    if database.socket:  # Cloud SQL connector socket on Cloud Run
        return URL.create('mysql+pymysql', username=database.user, password=database.password,
                          database=database.database, query={'charset': 'utf8mb4', 'unix_socket': database.socket})
    return URL.create('mysql+pymysql', username=database.user, password=database.password, host=database.host,
                      port=database.port, database=database.database, query={'charset': 'utf8mb4'})


def create_database_engine(database: DatabaseConfig):
    return create_engine(database_url(database), pool_pre_ping=True)


@lru_cache
def _session_factory() -> sessionmaker[Session]:
    # Delay engine creation until first use so database-free tests and commands can run.
    return sessionmaker(bind=create_database_engine(load_config().database), expire_on_commit=False)


def get_db() -> Iterator[Session]:
    """Provide a session via Depends(get_db). Integration tests use a dedicated MySQL 8.0 connection."""
    with _session_factory()() as session:
        yield session
