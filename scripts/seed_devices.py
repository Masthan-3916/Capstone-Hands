import sys
from pathlib import Path

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import Base, SessionLocal, engine
from app.models import Device


DEVICES = [
    {"name": "Cisco-Core-Router-01", "device_type": "router", "ip_address": "192.168.60.11", "status": "online"},
    {"name": "Branch-Router-02", "device_type": "router", "ip_address": "192.168.60.12", "status": "offline"},
    {"name": "Office-Router-03", "device_type": "router", "ip_address": "192.168.60.13", "status": "online"},
    {"name": "Edge-Router-04", "device_type": "router", "ip_address": "192.168.60.14", "status": "online"},
    {"name": "Lab-Router-05", "device_type": "router", "ip_address": "192.168.60.15", "status": "offline"},
    {"name": "Cisco-Edge-Switch-01", "device_type": "switch", "ip_address": "10.20.60.21", "status": "online"},
    {"name": "Floor-Switch-02", "device_type": "switch", "ip_address": "10.20.60.22", "status": "online"},
    {"name": "Branch-Switch-03", "device_type": "switch", "ip_address": "10.20.60.23", "status": "offline"},
    {"name": "Lab-Switch-04", "device_type": "switch", "ip_address": "10.20.60.24", "status": "online"},
    {"name": "Access-Switch-05", "device_type": "switch", "ip_address": "10.20.60.25", "status": "online"},
    {"name": "App-Server-01", "device_type": "server", "ip_address": "172.16.60.31", "status": "online"},
    {"name": "Database-Server-02", "device_type": "server", "ip_address": "172.16.60.32", "status": "online"},
    {"name": "Backup-Server-03", "device_type": "server", "ip_address": "172.16.60.33", "status": "offline"},
    {"name": "File-Server-04", "device_type": "server", "ip_address": "172.16.60.34", "status": "online"},
    {"name": "Monitoring-Server-05", "device_type": "server", "ip_address": "172.16.60.35", "status": "online"},
]


def seed_devices(db: Session) -> tuple[int, int]:
    inserted = 0
    skipped = 0
    for row in DEVICES:
        existing = db.scalar(
            select(Device.device_id).where(
                or_(Device.name == row["name"], Device.ip_address == row["ip_address"])
            )
        )
        if existing is not None:
            skipped += 1
            continue
        db.add(Device(**row))
        inserted += 1
    db.commit()
    return inserted, skipped


def main() -> None:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        inserted, skipped = seed_devices(db)
    print(f"Seed complete: inserted={inserted}, skipped={skipped}")


if __name__ == "__main__":
    main()