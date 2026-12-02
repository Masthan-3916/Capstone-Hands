import logging
import os
from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response, status
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import Base, engine, get_db
from app.models import Device
from app.schemas import DeviceCreate, DeviceRead


logger = logging.getLogger("netpulse.api")
DEFAULT_PAGE_SIZE = int(os.getenv("DEFAULT_PAGE_SIZE", "20"))


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="NetPulse API", version="1.0.0", lifespan=lifespan)


@app.middleware("http")
async def add_request_id(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID") or str(uuid4())
    response: Response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    logger.info("%s %s status=%s request_id=%s", request.method, request.url.path, response.status_code, request_id)
    return response


@app.get("/devices", response_model=list[DeviceRead])
def list_devices(
    status_filter: str | None = Query(default=None, alias="status", pattern="^(online|offline)$"),
    device_type: str | None = Query(default=None, min_length=1),
    search: str | None = Query(default=None, min_length=1),
    limit: int | None = Query(default=None, ge=1, le=100),
    offset: int | None = Query(default=None, ge=0),
    db: Session = Depends(get_db),
) -> list[Device]:
    statement = select(Device)
    if status_filter is not None:
        statement = statement.where(Device.status == status_filter)
    if device_type is not None:
        statement = statement.where(Device.device_type == device_type)
    if search is not None:
        pattern = f"%{search}%"
        statement = statement.where(or_(Device.name.ilike(pattern), Device.ip_address.ilike(pattern)))

    statement = statement.order_by(Device.device_id)
    if limit is not None:
        statement = statement.offset(offset or 0).limit(limit)
    elif offset is not None:
        statement = statement.offset(offset).limit(DEFAULT_PAGE_SIZE)
    return list(db.scalars(statement).all())


@app.post("/devices", response_model=DeviceRead, status_code=status.HTTP_201_CREATED)
def create_device(payload: DeviceCreate, db: Session = Depends(get_db)) -> Device:
    existing = db.scalar(
        select(Device.device_id).where(
            or_(Device.name == payload.name, Device.ip_address == payload.ip_address)
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A device with this name or IP address already exists",
        )

    device = Device(**payload.model_dump())
    db.add(device)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A device with this IP address already exists") from exc
    db.refresh(device)
    return device