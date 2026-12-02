from pydantic import BaseModel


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