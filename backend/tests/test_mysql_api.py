import pytest
from fastapi import Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db


@pytest.mark.mysql
def test_api_writes_and_reads_on_mysql(mysql_app, mysql_client, mysql_connection):
    mysql_connection.exec_driver_sql(
        "CREATE TEMPORARY TABLE test_items (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80))"
    )

    @mysql_app.post("/api/_test/items")
    def add_item(name: str, db: Session = Depends(get_db)):
        result = db.execute(text("INSERT INTO test_items (name) VALUES (:name)"), {"name": name})
        db.commit()
        return {"id": result.lastrowid}

    @mysql_app.get("/api/_test/items/{item_id}")
    def read_item(item_id: int, db: Session = Depends(get_db)):
        name = db.execute(text("SELECT name FROM test_items WHERE id = :id"), {"id": item_id}).scalar_one()
        return {"name": name}

    try:
        created = mysql_client.post("/api/_test/items", params={"name": "sample"})
        assert created.status_code == 200
        item_id = created.json()["id"]
        assert item_id > 0
        response = mysql_client.get(f"/api/_test/items/{item_id}")
        assert response.status_code == 200
        assert response.json() == {"name": "sample"}
    finally:
        mysql_connection.exec_driver_sql("DROP TEMPORARY TABLE test_items")
