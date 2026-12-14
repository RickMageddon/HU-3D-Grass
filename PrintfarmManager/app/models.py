from datetime import datetime, timezone
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, PlainSerializer
from pydantic.alias_generators import to_camel


class PrinterOut(BaseModel):
    id: int
    name: str
    model: str | None
    status: str
    location: str | None
    ip_address: str | None


class PrinterCreate(BaseModel):
    name: str
    model: str | None = None
    location: str | None = None
    serial_number: str | None = None
    ip_address: str | None = None
    sensor_ip: str | None = None
    raspberry_pi_ip: str | None = None


# ---------- robot arm ----------
def _to_utc_iso(value: datetime) -> str:
    # TIMESTAMP columns hold UTC without a time zone; mark them as UTC for the browser
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


UtcDatetime = Annotated[datetime, PlainSerializer(_to_utc_iso, return_type=str)]

QueueStatus = Literal["queued", "active", "paused", "completed", "failed", "cancelled"]
Priority = Literal["low", "normal", "high"]


class CamelModel(BaseModel):
    # snake_case in Python, camelCase in the JSON the dashboard reads
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class RobotArmOut(CamelModel):
    id: int
    name: str
    brand: str | None
    model: str | None
    serial_number: str | None
    firmware_version: str | None
    ip_address: str | None
    location: str | None
    connection_status: str | None
    operational_status: str | None
    last_seen_at: UtcDatetime | None
    created_at: UtcDatetime | None
    updated_at: UtcDatetime | None


class QueueItemOut(CamelModel):
    id: int
    robot_arm_id: int | None
    print_job_id: int | None
    printer_id: int | None
    task_type: str | None
    status: QueueStatus | None
    priority: Priority | None
    quantity: int | None
    estimated_duration: int | None
    started_at: UtcDatetime | None
    completed_at: UtcDatetime | None
    created_at: UtcDatetime | None
    updated_at: UtcDatetime | None


class PrintJobOut(CamelModel):
    id: int
    printer_id: int | None
    user_id: int | None
    file_name: str | None
    file_path: str | None
    file_size: str | None
    status: str | None
    progress: int | None
    time_remaining: str | None
    time_elapsed: str | None
    started_at: UtcDatetime | None
    completed_at: str | None
    queue_position: int | None
    estimated_time: str | None
    material: str | None
    current_layer: int | None
    total_layers: int | None
    volume: float | None
    created_at: UtcDatetime | None
    updated_at: UtcDatetime | None


class QueueStatusUpdate(CamelModel):
    status: QueueStatus


class CreatedTaskOut(CamelModel):
    item: QueueItemOut
    job: PrintJobOut
