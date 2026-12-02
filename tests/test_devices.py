from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import Device
from scripts.seed_devices import DEVICES, seed_devices


@pytest.fixture
def client() -> Iterator[TestClient]:
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=test_engine)
    test_sessions = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)

    def override_get_db():
        with test_sessions() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    test_engine.dispose()


def insert_sample_devices(client: TestClient) -> None:
    with next(app.dependency_overrides[get_db]()) as db:
        db.add_all(
            [
                Device(device_id="a-device", name="Cisco Router", device_type="router", ip_address="192.0.2.1", status="online"),
                Device(device_id="b-device", name="Branch Router", device_type="router", ip_address="192.0.2.2", status="offline"),
                Device(device_id="c-device", name="Lab Switch", device_type="switch", ip_address="192.0.2.3", status="online"),
            ]
        )
        db.commit()


def test_list_returns_all_and_preserves_request_id(client: TestClient) -> None:
    insert_sample_devices(client)
    response = client.get("/devices", headers={"X-Request-ID": "lab-request-7"})

    assert response.status_code == 200
    assert [row["device_id"] for row in response.json()] == ["a-device", "b-device", "c-device"]
    assert response.headers["X-Request-ID"] == "lab-request-7"


@pytest.mark.parametrize(
    ("query", "expected_names"),
    [
        ("status=offline", ["Branch Router"]),
        ("device_type=router", ["Cisco Router", "Branch Router"]),
        ("search=Cisco", ["Cisco Router"]),
    ],
)
def test_list_filters(client: TestClient, query: str, expected_names: list[str]) -> None:
    insert_sample_devices(client)

    response = client.get(f"/devices?{query}")

    assert response.status_code == 200
    assert [row["name"] for row in response.json()] == expected_names


def test_pagination_sorts_before_slicing_and_uses_default_page_size(client: TestClient) -> None:
    insert_sample_devices(client)

    response = client.get("/devices?limit=1&offset=1")
    default_page = client.get("/devices?offset=1")

    assert [row["device_id"] for row in response.json()] == ["b-device"]
    assert [row["device_id"] for row in default_page.json()] == ["b-device", "c-device"]


@pytest.mark.parametrize("query", ["limit=0", "limit=101", "offset=-1"])
def test_invalid_pagination_returns_422(client: TestClient, query: str) -> None:
    assert client.get(f"/devices?{query}").status_code == 422


def test_create_device_validates_payload_and_prevents_duplicates(client: TestClient) -> None:
    payload = {
        "name": "Chennai-Edge-Router",
        "device_type": "router",
        "ip_address": "192.168.80.10",
        "status": "online",
    }

    created = client.post("/devices", json=payload)
    duplicate = client.post("/devices", json=payload)
    invalid_ip = client.post("/devices", json={**payload, "name": "Other", "ip_address": "not-an-ip"})
    invalid_type = client.post("/devices", json={**payload, "name": "Other", "device_type": "printer"})

    assert created.status_code == 201
    assert created.json()["name"] == "Chennai-Edge-Router"
    assert duplicate.status_code == 409
    assert "already exists" in duplicate.json()["detail"]
    assert invalid_ip.status_code == 422
    assert invalid_type.status_code == 422


def test_seed_is_exact_and_idempotent() -> None:
    test_engine = create_engine("sqlite://", poolclass=StaticPool)
    Base.metadata.create_all(bind=test_engine)
    test_sessions = sessionmaker(bind=test_engine)
    with test_sessions() as db:
        first = seed_devices(db)
        second = seed_devices(db)
        assert first == (15, 0)
        assert second == (0, 15)
        assert db.query(Device).count() == len(DEVICES)
    test_engine.dispose()