from fastapi import APIRouter, HTTPException
from psycopg.errors import UniqueViolation

from ..db import pool
from ..models import PrinterCreate, PrinterOut

router = APIRouter(tags=["printers"])


@router.get("/printers", response_model=list[PrinterOut])
async def list_printers():
    async with pool.connection() as conn:
        cur = await conn.execute(
            "SELECT id, name, model, status, location, ipAddress AS ip_address FROM printer ORDER BY id"
        )
        return await cur.fetchall()


@router.post("/printers", response_model=PrinterOut, status_code=201)
async def create_printer(printer: PrinterCreate):
    try:
        async with pool.connection() as conn:
            cur = await conn.execute(
                """
                INSERT INTO printer
                    (name, model, location, serialNumber, ipAddress, sensorIp, raspberryPiIp)
                VALUES
                    (%(name)s, %(model)s, %(location)s, %(serial_number)s,
                     %(ip_address)s, %(sensor_ip)s, %(raspberry_pi_ip)s)
                RETURNING id, name, model, status, location, ipAddress AS ip_address
                """,
                printer.model_dump(),
            )
            return await cur.fetchone()
    except UniqueViolation:
        raise HTTPException(status_code=409, detail="A printer with this name already exists")
