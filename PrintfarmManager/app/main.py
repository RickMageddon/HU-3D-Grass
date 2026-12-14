from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException

from .db import pool
from .routers import print_jobs, printers, robot_arm_queue, robot_arms


@asynccontextmanager
async def lifespan(app: FastAPI):
    # wait=True: the app refuses to start if the database can't be reached
    await pool.open(wait=True, timeout=10)
    yield
    await pool.close()


app = FastAPI(title="Printfarm manager", lifespan=lifespan)

app.include_router(printers.router)
app.include_router(robot_arms.router)
app.include_router(robot_arm_queue.router)
app.include_router(print_jobs.router)


# ---------- endpoints ----------
@app.get("/health")
async def health():
    try:
        async with pool.connection() as conn:
            await conn.execute("SELECT 1")
    except Exception:
        raise HTTPException(status_code=503, detail="database unavailable")
    return {"status": "ok", "db": "ok"}
