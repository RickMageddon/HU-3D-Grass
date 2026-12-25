import aiofiles
from pathlib import Path
from uuid import uuid4
from fastapi import UploadFile, HTTPException

UPLOAD_DIR = Path("/app/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

async def save_upload(file: UploadFile) -> str:

    if not file.filename.lower().endswith(".zip"):
        raise HTTPException(415, "Only ZIP files are supported")

    filename = f"{uuid4()}.zip"
    target = UPLOAD_DIR / filename

    async with aiofiles.open(target, "wb") as out:
        while chunk := await file.read(1024 * 1024):
            await out.write(chunk)

    await file.close()

    return filename