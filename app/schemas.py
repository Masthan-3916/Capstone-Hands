from ipaddress import ip_address
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class DeviceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    device_type: Literal["router", "switch", "server"]
    ip_address: str = Field(min_length=1, max_length=45)
    status: Literal["online", "offline"] = "online"

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Device name is required")
        return value

    @field_validator("ip_address")
    @classmethod
    def validate_ip_address(cls, value: str) -> str:
        value = value.strip()
        try:
            ip_address(value)
        except ValueError as exc:
            raise ValueError("IP address must be a valid IPv4 or IPv6 address") from exc
        return value


class DeviceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    device_id: str
    name: str
    device_type: str
    ip_address: str
    status: Literal["online", "offline"]