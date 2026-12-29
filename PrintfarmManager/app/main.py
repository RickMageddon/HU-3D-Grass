from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, UploadFile, File
from psycopg.errors import UniqueViolation
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool
from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path

from .models import PrinterCreate, PrinterOut
from app.services.upload import UPLOAD_DIR, save_upload, extract_upload


# ---------- settings (reads DATABASE_URL from the environment or .env) ----------
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str


settings = Settings()


# ---------- database pool ----------
pool = AsyncConnectionPool(
    settings.database_url,
    open=False,
    kwargs={"row_factory": dict_row},
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # wait=True: the app refuses to start if the database can't be reached
    await pool.open(wait=True, timeout=10)
    yield
    await pool.close()


app = FastAPI(title="Printfarm manager", lifespan=lifespan)


# ---------- endpoints ----------
@app.get("/health")
async def health():
    try:
        async with pool.connection() as conn:
            await conn.execute("SELECT 1")
    except Exception:
        raise HTTPException(status_code=503, detail="database unavailable")
    return {"status": "ok", "db": "ok"}

# Print file upload endpoint
@app.post("/upload/stream")
async def upload_stream(file: UploadFile = File(...)):
    # upload file
    filename = await save_upload(file)

    # extract print data
    file_path = UPLOAD_DIR / filename
    print_data = extract_upload(file_path)

    return {
        "filename": filename,
        "message": "Upload successful",
        "print_data": print_data
    }

@app.get("/printers", response_model=list[PrinterOut])
async def list_printers():
    async with pool.connection() as conn:
        cur = await conn.execute(
            "SELECT id, name, model, status, location, ipAddress AS ip_address FROM printer ORDER BY id"
        )
        return await cur.fetchall()


@app.post("/printers", response_model=PrinterOut, status_code=201)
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