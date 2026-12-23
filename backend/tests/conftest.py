import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import load_config
from app.core.database import create_database_engine, get_db
from app.main import create_app


@pytest.fixture
def app():
    application = create_app()

    def database_access_disabled():
        pytest.fail("This endpoint uses the database. Mark the test mysql and use mysql_app or mysql_client.")

    application.dependency_overrides[get_db] = database_access_disabled
    return application


@pytest.fixture
def client(app):
    with TestClient(app) as client:
        yield client


@pytest.fixture(scope="session")
def mysql_engine():
    config = load_config().database
    if (config.host, config.database, config.user) != ("mysql-test", "app_test", "test_runner"):
        pytest.fail("Run MySQL tests using compose.test.yml and its dedicated database.")
    engine = create_database_engine(config)
    try:
        with engine.connect() as connection:
            version, database = connection.exec_driver_sql("SELECT VERSION(), DATABASE()").one()
            if not version.startswith("8.0.") or database != config.database:
                pytest.fail(f"Unexpected migration target: {version}, {database}")
        command.upgrade(Config("alembic.ini"), "head")
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def mysql_connection(mysql_engine):
    with mysql_engine.connect() as connection:
        transaction = connection.begin()
        try:
            yield connection
        finally:
            transaction.rollback()


@pytest.fixture
def mysql_app(app, mysql_connection):
    def test_session():
        with Session(bind=mysql_connection, join_transaction_mode="create_savepoint",
                     expire_on_commit=False) as session:
            yield session

    app.dependency_overrides[get_db] = test_session
    return app


@pytest.fixture
def mysql_client(mysql_app):
    with TestClient(mysql_app) as client:
        yield client
