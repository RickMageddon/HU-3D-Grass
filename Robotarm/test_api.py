"""Offline check of the API with a fake robot (no hardware): python3 test_api.py"""
import tempfile
import time
from pathlib import Path

from fastapi.testclient import TestClient

import api

tmp = Path(tempfile.mkdtemp())
api.SRC_DIR, api.TASK_DIR = tmp, tmp / "tasks"
(tmp / "PRINTER1.LS").write_text("/PROG  PRINTER1\n/MN\n/END\n")

uploaded, ran = {}, []
api.robot.upload = lambda program, source: uploaded.__setitem__(program, source)
api.robot.programs = lambda: ["PRINTER1", "TASK1"]
api.robot.alarms = lambda n=5: []
api.robot.check_ready = lambda: None
api.robot.run = lambda program, timeout=600: (time.sleep(0.2), ran.append(program))

LS = "/PROG  WHATEVER\n/ATTR\n/MN\n   1:J P[1] 10% FINE ;\n/END\n"
c = TestClient(api.app)

names = {t["name"] for t in c.get("/tasks").json()}
assert {"PRINTER1", "PRINTER2", "PRINTER3", "SHELVE"} <= names and "PI_MOVE" not in names
assert c.get("/tasks/printer1").text.startswith("/PROG  PRINTER1")

r = c.put("/tasks/pakop", content=LS)  # new task -> first free slot, header rewritten
assert r.status_code == 200 and r.json()["program"] == "TASK1", r.text
assert uploaded["TASK1"].startswith("/PROG  TASK1")
assert c.get("/tasks/PAKOP").text == uploaded["TASK1"]
assert c.put("/tasks/pakop", content=LS).json()["program"] == "TASK1"  # change = same slot
assert c.put("/tasks/other", content=LS).json()["program"] == "TASK2"
assert c.put("/tasks/PRINTER1", content=LS).json()["program"] == "PRINTER1"  # built-in keeps its name
for bad, code in [("PI_MOVE", 400), ("TASK3", 400), ("PI_PING", 403), ("bad name", 400)]:
    assert c.put(f"/tasks/{bad}", content=LS).status_code == code, bad
assert c.put("/tasks/x", content="nonsense").status_code == 422

assert c.post("/tasks/nope/run").status_code == 404
assert c.post("/tasks/pakop/run").status_code == 202
assert c.post("/tasks/pakop/run").status_code == 409  # already running
assert c.put("/tasks/pakop", content=LS).status_code == 409  # no upload while running
time.sleep(0.4)
assert c.get("/run").json()["state"] == "done" and ran == ["TASK1"]

assert c.delete("/tasks/pakop").status_code == 200 and c.get("/tasks/pakop").status_code == 404
assert c.delete("/tasks/PRINTER1").status_code == 404
print("ok")
