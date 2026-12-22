from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine

from app.core.config import load_config
from app.core.database import database_url
from app.models import Base

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name, disable_existing_loggers=False)

target_metadata = Base.metadata


def run_migrations_online():
    engine = create_engine(database_url(load_config().database), connect_args={'connect_timeout': 5})
    try:
        with engine.connect() as connection:
            context.configure(connection=connection, target_metadata=target_metadata)
            with context.begin_transaction():
                context.run_migrations()
    finally:
        engine.dispose()


run_migrations_online()
