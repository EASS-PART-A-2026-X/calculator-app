"""Per-browser ownership (X-Client-Id), row caps, and the in-place database upgrade."""

import sqlite3
import uuid

import pytest
from fastapi.testclient import TestClient

from app.db import init_db, make_engine
from app.main import create_app

A = {"X-Client-Id": str(uuid.uuid4())}
B = {"X-Client-Id": str(uuid.uuid4())}
BODY = {"operation": "add", "a": 2, "b": 3}


def create(client: TestClient, headers: dict | None = None) -> dict:
    response = client.post("/calculations", json=BODY, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def test_another_owner_sees_nothing_and_cannot_touch_the_row(client):
    row = create(client, A)
    url = f"/calculations/{row['id']}"

    assert client.get("/calculations", headers=B).json() == []
    assert client.get(url, headers=B).status_code == 404
    assert client.patch(url, json={"a": 9}, headers=B).status_code == 404
    assert client.delete(url, headers=B).status_code == 404

    # The owner still has the row, unchanged.
    assert client.get(url, headers=A).json() == row


def test_the_owner_can_read_update_and_delete(client):
    row = create(client, A)
    url = f"/calculations/{row['id']}"
    assert client.get("/calculations", headers=A).json() == [row]
    assert client.patch(url, json={"a": 10}, headers=A).json()["result"] == 13
    assert client.delete(url, headers=A).status_code == 204


def test_responses_never_contain_the_owner(client):
    row = create(client, A)
    assert "owner_id" not in row
    assert "owner_id" not in client.get("/calculations", headers=A).json()[0]


def test_a_client_cannot_set_the_owner_in_the_body(client):
    response = client.post("/calculations", json={**BODY, "owner_id": "public"}, headers=A)
    assert response.status_code == 422


def test_no_header_is_the_shared_public_bucket(client):
    public_row = create(client)
    own_row = create(client, A)
    assert client.get("/calculations").json() == [public_row]
    assert client.get("/calculations", headers=A).json() == [own_row]
    assert client.get(f"/calculations/{own_row['id']}").status_code == 404
    assert client.get(f"/calculations/{public_row['id']}", headers=A).status_code == 404


def test_the_literal_owner_public_cannot_be_claimed_with_a_header(client):
    create(client)
    assert client.get("/calculations", headers={"X-Client-Id": "public"}).status_code == 400


@pytest.mark.parametrize(
    "bad_id",
    [
        "abc",
        "x" * 36,
        str(uuid.uuid1()),  # a valid UUID, but version 1
        "{" + str(uuid.uuid4()) + "}",  # uuid.UUID() accepts braces; we do not
        uuid.uuid4().hex,  # 32 characters, no hyphens
        "",
    ],
)
def test_invalid_client_id_is_400_on_every_route(client, bad_id):
    headers = {"X-Client-Id": bad_id}
    row = create(client, A)
    url = f"/calculations/{row['id']}"
    responses = [
        client.get("/calculations", headers=headers),
        client.post("/calculations", json=BODY, headers=headers),
        client.get(url, headers=headers),
        client.patch(url, json={"a": 1}, headers=headers),
        client.delete(url, headers=headers),
    ]
    assert [r.status_code for r in responses] == [400] * 5
    assert responses[0].json() == {"detail": "Invalid X-Client-Id header."}
    assert client.get(url, headers=A).status_code == 200  # nothing was changed


def test_uppercase_client_id_is_the_same_owner(client):
    row = create(client, {"X-Client-Id": A["X-Client-Id"].upper()})
    assert client.get("/calculations", headers=A).json() == [row]


def test_per_owner_cap_gives_409_and_frees_up_after_a_delete(client, monkeypatch):
    monkeypatch.setenv("MAX_ROWS_PER_OWNER", "3")
    rows = [create(client, A) for _ in range(3)]
    full = client.post("/calculations", json=BODY, headers=A)
    assert full.status_code == 409
    assert full.json()["detail"] == "Limit reached: up to 3 saved calculations. Delete some first."

    assert create(client, B)  # another owner is not affected
    client.delete(f"/calculations/{rows[0]['id']}", headers=A)
    assert create(client, A)  # room again


def test_total_cap_gives_503(client, monkeypatch):
    monkeypatch.setenv("MAX_ROWS_TOTAL", "2")
    create(client, A)
    create(client, B)
    response = client.post("/calculations", json=BODY, headers={"X-Client-Id": str(uuid.uuid4())})
    assert response.status_code == 503
    assert response.json() == {"detail": "Storage limit reached."}


def test_a_broken_cap_value_falls_back_to_the_default(client, monkeypatch):
    monkeypatch.setenv("MAX_ROWS_PER_OWNER", "lots")
    assert create(client, A)


def test_update_and_delete_are_not_limited_by_the_cap(client, monkeypatch):
    row = create(client, A)
    monkeypatch.setenv("MAX_ROWS_PER_OWNER", "1")
    assert client.patch(f"/calculations/{row['id']}", json={"a": 4}, headers=A).status_code == 200
    assert client.delete(f"/calculations/{row['id']}", headers=A).status_code == 204


# --- upgrading a database created before ownership existed ---


def make_old_database(path) -> None:
    connection = sqlite3.connect(path)
    connection.executescript(
        """
        CREATE TABLE calculation (
            id INTEGER NOT NULL PRIMARY KEY,
            operation VARCHAR(16) NOT NULL,
            a FLOAT NOT NULL,
            b FLOAT NOT NULL,
            result FLOAT NOT NULL,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL
        );
        INSERT INTO calculation VALUES (1, 'add', 1, 2, 3, '2026-01-01 00:00:00', '2026-01-01 00:00:00');
        """
    )
    connection.commit()
    connection.close()


def test_an_old_database_is_upgraded_and_old_rows_become_public(tmp_path):
    path = tmp_path / "old.db"
    make_old_database(path)
    with TestClient(create_app(f"sqlite:///{path.as_posix()}")) as client:
        old = client.get("/calculations").json()
        assert [row["id"] for row in old] == [1]
        assert client.get("/calculations", headers=A).json() == []
        assert create(client, A)["id"] == 2  # new rows work


def test_the_upgrade_adds_the_index_and_is_safe_to_run_twice(tmp_path):
    path = tmp_path / "old.db"
    make_old_database(path)
    engine = make_engine(f"sqlite:///{path.as_posix()}")
    init_db(engine)
    init_db(engine)
    engine.dispose()

    connection = sqlite3.connect(path)
    indexes = [row[1] for row in connection.execute("PRAGMA index_list(calculation)")]
    owner = connection.execute("SELECT owner_id FROM calculation WHERE id = 1").fetchone()
    connection.close()
    assert "ix_calculation_owner_id" in indexes
    assert owner == ("public",)


def test_a_new_database_has_the_column_without_an_upgrade(tmp_path):
    path = tmp_path / "new.db"
    engine = make_engine(f"sqlite:///{path.as_posix()}")
    init_db(engine)
    init_db(engine)
    engine.dispose()
    connection = sqlite3.connect(path)
    columns = [row[1] for row in connection.execute("PRAGMA table_info(calculation)")]
    connection.close()
    assert "owner_id" in columns
