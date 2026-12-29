import aiofiles
from pathlib import Path
from uuid import uuid4
from fastapi import UploadFile, HTTPException
import xml.etree.ElementTree as ET
import zipfile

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

def extract_upload(file_path):
    """
    Extracts data from printjob data file and retruns it in a dict
    """

    # extraction data, add more values here to extract them
    print_data = {
        "name": "Name",
        "print_time": "JobTimeInSeconds",
        "volume": "TotalPrintVolume",
        "material": "Material/Name"
    }

    # check if its a zip file
    if not zipfile.is_zipfile(file_path):
        raise ValueError("Uploaded file is not a valid ZIP archive")
    
    # check for printjob.abj
    with zipfile.ZipFile(file_path, "r") as archive:
        matches = [
            name for name in archive.namelist()
            if name.split("/")[-1] == "printjob.apj"
        ]

        # check if exacetly one data file exists
        if len(matches) != 1:
            raise ValueError("PrintFile must contain exactly one printjob.abj")

        with archive.open(matches[0]) as apj_file:
            root = ET.parse(apj_file).getroot()

        # get every requested field
        for key, field in print_data.items():
            value = root.findtext(field)

            # check if field exists or is empty
            if value is None or not value.strip():
                raise ValueError(f"Missing field: {field}")

            # add data to dictionary 
            print_data[key] = value

    return print_data