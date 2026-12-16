from fastapi import APIRouter

from ..db import pool
from ..models import PrintJobOut

router = APIRouter(tags=["print jobs"])

PRINT_JOB_COLUMNS = """
    id, printerId AS printer_id, userId AS user_id, fileName AS file_name, filePath AS file_path,
    fileSize AS file_size, status, progress, timeRemaining::text AS time_remaining,
    timeElapsed::text AS time_elapsed, startedAt AS started_at, completedAt AS completed_at,
    queuePosition AS queue_position, estimatedTime AS estimated_time, material,
    currentLayer AS current_layer, totalLayers AS total_layers, volume,
    createdAt AS created_at, updatedAt AS updated_at
"""


@router.get("/print-jobs", response_model=list[PrintJobOut])
async def list_print_jobs():
    async with pool.connection() as conn:
        cur = await conn.execute(f"SELECT {PRINT_JOB_COLUMNS} FROM print_job ORDER BY id")
        return await cur.fetchall()
