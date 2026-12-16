from fastapi import APIRouter

from ..db import pool
from ..models import RobotArmOut

router = APIRouter(tags=["robot arms"])

ROBOT_ARM_COLUMNS = """
    id, name, brand, model, serialNumber AS serial_number, firmwareVersion AS firmware_version,
    ipAddress AS ip_address, location, connectionStatus AS connection_status,
    operationalStatus AS operational_status, lastSeenAt AS last_seen_at,
    createdAt AS created_at, updatedAt AS updated_at
"""


@router.get("/robot-arms", response_model=list[RobotArmOut])
async def list_robot_arms():
    async with pool.connection() as conn:
        cur = await conn.execute(f"SELECT {ROBOT_ARM_COLUMNS} FROM robot_arm ORDER BY id")
        return await cur.fetchall()
