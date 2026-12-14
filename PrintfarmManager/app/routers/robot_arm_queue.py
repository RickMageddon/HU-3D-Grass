from pathlib import Path
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile
from psycopg.errors import ForeignKeyViolation

from ..db import pool, settings, utc_now
from ..models import CreatedTaskOut, Priority, QueueItemOut, QueueStatusUpdate
from .print_jobs import PRINT_JOB_COLUMNS

router = APIRouter(tags=["robot arm queue"])

QUEUE_COLUMNS = """
    id, robotArmId AS robot_arm_id, printJobId AS print_job_id, printerId AS printer_id,
    taskType AS task_type, status, priority, quantity, estimatedDuration AS estimated_duration,
    startedAt AS started_at, completedAt AS completed_at, createdAt AS created_at, updatedAt AS updated_at
"""

SUPPORTED_EXTENSIONS = {".stl", ".step", ".stp", ".3mf", ".obj", ".gcode", ".sl1", ".ctb", ".photon"}
MAX_UPLOAD_BYTES = 200 * 1024 * 1024
FINISHED_STATUSES = {"completed", "failed", "cancelled"}
ALLOWED_TRANSITIONS = {
    "queued": {"active", "cancelled"},
    "active": {"paused", "completed", "failed", "cancelled"},
    "paused": {"active", "cancelled"},
}


@router.get("/robot-arm-queue", response_model=list[QueueItemOut])
async def list_robot_arm_queue():
    async with pool.connection() as conn:
        cur = await conn.execute(f"SELECT {QUEUE_COLUMNS} FROM robot_arm_queue ORDER BY id")
        return await cur.fetchall()


@router.post("/robot-arm-queue", response_model=CreatedTaskOut, status_code=201)
async def create_robot_arm_task(
    robot_arm_id: Annotated[int, Form(alias="robotArmId")],
    printer_id: Annotated[int, Form(alias="printerId")],
    file: Annotated[UploadFile, File()],
    quantity: Annotated[int, Form(ge=1)] = 1,
    priority: Annotated[Priority, Form()] = "normal",
):
    file_name = Path(file.filename or "").name
    if Path(file_name).suffix.lower() not in SUPPORTED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="This file type is not supported")

    content = await file.read()
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="This file is too large")

    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    file_path = upload_dir / f"{uuid4().hex}_{file_name}"
    file_path.write_bytes(content)

    now = utc_now()
    try:
        async with pool.connection() as conn, conn.transaction():
            cur = await conn.execute(
                f"""
                INSERT INTO print_job
                    (printerId, fileName, filePath, fileSize, status, createdAt, updatedAt)
                VALUES
                    (%(printer_id)s, %(file_name)s, %(file_path)s, %(file_size)s, 'queued', %(now)s, %(now)s)
                RETURNING {PRINT_JOB_COLUMNS}
                """,
                {
                    "printer_id": printer_id,
                    "file_name": file_name,
                    "file_path": str(file_path),
                    "file_size": str(len(content)),
                    "now": now,
                },
            )
            job = await cur.fetchone()
            cur = await conn.execute(
                f"""
                INSERT INTO robot_arm_queue
                    (robotArmId, printJobId, printerId, taskType, status, priority, quantity,
                     estimatedDuration, createdAt, updatedAt)
                VALUES
                    (%(robot_arm_id)s, %(print_job_id)s, %(printer_id)s, 'pick_and_place', 'queued',
                     %(priority)s, %(quantity)s, 0, %(now)s, %(now)s)
                RETURNING {QUEUE_COLUMNS}
                """,
                {
                    "robot_arm_id": robot_arm_id,
                    "print_job_id": job["id"],
                    "printer_id": printer_id,
                    "priority": priority,
                    "quantity": quantity,
                    "now": now,
                },
            )
            item = await cur.fetchone()
    except ForeignKeyViolation:
        file_path.unlink(missing_ok=True)
        raise HTTPException(status_code=404, detail="Robot arm or printer not found")

    return {"item": item, "job": job}


@router.patch("/robot-arm-queue/{task_id}", response_model=QueueItemOut)
async def update_robot_arm_task(task_id: int, update: QueueStatusUpdate):
    async with pool.connection() as conn, conn.transaction():
        cur = await conn.execute(
            "SELECT status, robotArmId AS robot_arm_id, startedAt AS started_at, completedAt AS completed_at "
            "FROM robot_arm_queue WHERE id = %s FOR UPDATE",
            (task_id,),
        )
        task = await cur.fetchone()
        if task is None:
            raise HTTPException(status_code=404, detail="Task not found")
        if update.status not in ALLOWED_TRANSITIONS.get(task["status"], set()):
            raise HTTPException(
                status_code=409, detail=f"A {task['status']} task cannot become {update.status}"
            )

        if update.status == "active":
            await conn.execute("SELECT id FROM robot_arm WHERE id = %s FOR UPDATE", (task["robot_arm_id"],))
            cur = await conn.execute(
                "SELECT 1 FROM robot_arm_queue "
                "WHERE robotArmId = %s AND id <> %s AND status IN ('active', 'paused')",
                (task["robot_arm_id"], task_id),
            )
            if await cur.fetchone() is not None:
                raise HTTPException(status_code=409, detail="This robot arm is already busy with another task")

        now = utc_now()
        cur = await conn.execute(
            f"""
            UPDATE robot_arm_queue
            SET status = %(status)s, startedAt = %(started_at)s, completedAt = %(completed_at)s,
                updatedAt = %(now)s
            WHERE id = %(id)s
            RETURNING {QUEUE_COLUMNS}
            """,
            {
                "status": update.status,
                "started_at": task["started_at"] or (now if update.status == "active" else None),
                "completed_at": now if update.status in FINISHED_STATUSES else task["completed_at"],
                "now": now,
                "id": task_id,
            },
        )
        return await cur.fetchone()


@router.delete("/robot-arm-queue/{task_id}", status_code=204)
async def delete_robot_arm_task(task_id: int):
    async with pool.connection() as conn, conn.transaction():
        cur = await conn.execute("SELECT status FROM robot_arm_queue WHERE id = %s FOR UPDATE", (task_id,))
        task = await cur.fetchone()
        if task is None:
            raise HTTPException(status_code=404, detail="Task not found")
        if task["status"] != "queued":
            raise HTTPException(status_code=409, detail="Only waiting tasks can be removed")
        await conn.execute("DELETE FROM robot_arm_queue WHERE id = %s", (task_id,))
    return Response(status_code=204)
