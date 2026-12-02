"""HTTP API for the FANUC arm: list, read, change, upload and run tasks. See README.md.

Start:  uvicorn api:app          (docs at http://127.0.0.1:8000/docs)

A "task" is a TP program the Pi can start through PI_DISP. The built-in tasks
(PRINTER1..3, SHELVE, ...) keep their own program name. New tasks you upload
get a free slot program TASK1..TASK25, which PI_DISP already dispatches, so
PI_DISP never has to change when you add a task.
"""
import ftplib
import json
import re
import threading
from pathlib import Path

from fastapi import Body, FastAPI, HTTPException
from fastapi.responses import JSONResponse, PlainTextResponse

from Source.fanuc_robot import FanucRobot

SRC_DIR = Path(__file__).parent        # sources of the built-in tasks (PRINTER1.LS, ...)
TASK_DIR = SRC_DIR / "tasks"           # sources of uploaded tasks + registry.json
SLOTS = FanucRobot.SLOTS
NOT_TASKS = {"PI_MOVE"}                # needs registers, not a standalone task
PROTECTED = NOT_TASKS | {"PI_PING"}    # the API may run but never replace these
NAME = re.compile(r"[A-Z][A-Z0-9_]{0,15}")

robot = FanucRobot()
app = FastAPI(title="FANUC arm API")
_lock = threading.Lock()
_run = {"task": None, "state": "idle", "error": None}  # state: idle | running | done | error


@app.exception_handler(OSError)  # robot unreachable, timeout, FTP refused
def _robot_error(_, e):
    return JSONResponse({"detail": f"robot: {e}"}, status_code=502)


@app.exception_handler(RuntimeError)  # dispatcher not running / busy
def _not_ready(_, e):
    return JSONResponse({"detail": str(e)}, status_code=409)


def _registry() -> dict[str, str]:
    f = TASK_DIR / "registry.json"
    return json.loads(f.read_text()) if f.exists() else {}


def _save_registry(reg: dict[str, str]) -> None:
    TASK_DIR.mkdir(exist_ok=True)
    (TASK_DIR / "registry.json").write_text(json.dumps(reg, indent=2) + "\n")


def _builtins() -> list[str]:
    return [p for p in robot.PROGRAMS if p not in SLOTS and p not in NOT_TASKS]


def _norm(name: str) -> str:
    name = name.upper()
    if not NAME.fullmatch(name) or name in SLOTS or name in NOT_TASKS:
        raise HTTPException(400, f"bad task name {name!r}: letters/digits/_, max 16, not TASKn or PI_MOVE")
    return name


def _program(name: str) -> str | None:
    """Controller program behind task `name`, or None if there is no such task."""
    return name if name in _builtins() else _registry().get(name)


def _source_file(program: str) -> Path:
    return (TASK_DIR if program in SLOTS else SRC_DIR) / f"{program}.LS"


@app.get("/status")
def status():
    return {"dispatcher_running": robot.dispatcher_running(),
            "R100_request": robot.get_reg(robot.REQ), "R101_running": robot.get_reg(robot.BUSY),
            "joints": robot.joints(), "alarms": robot.alarms(5), "run": _run}


@app.get("/tasks")
def list_tasks():
    on_controller = set(robot.programs())
    reg = _registry()
    names = {**{b: b for b in _builtins()}, **reg}
    return [{"name": n, "program": p, "number": robot.PROGRAMS[p], "builtin": n not in reg,
             "on_controller": p in on_controller, "editable": p not in PROTECTED}
            for n, p in names.items()]


@app.get("/tasks/{name}", response_class=PlainTextResponse)
def get_task(name: str):
    program = _program(name.upper())
    if not program:
        raise HTTPException(404, f"no task {name}")
    f = _source_file(program)
    if not f.exists():
        raise HTTPException(404, f"no local source for {name} ({f.name}); it only exists on the controller")
    return f.read_text()


@app.put("/tasks/{name}")
def put_task(name: str, source: str = Body(..., media_type="text/plain")):
    """Create or replace a task. Body = the .LS program text. Does not run it."""
    name = _norm(name)
    if name in PROTECTED:
        raise HTTPException(403, f"{name} is protected")
    if not (re.search(r"^/PROG\s+\S+", source, re.M) and re.search(r"^/MN\s*$", source, re.M)
            and re.search(r"^/END\s*$", source, re.M)):
        raise HTTPException(422, "source is not a .LS program (need /PROG, /MN and /END)")
    with _lock:
        if _run["state"] == "running":
            raise HTTPException(409, "a task is running; wait for it to finish")
        reg = _registry()
        program = _program(name)
        if program is None:
            free = [s for s in SLOTS if s not in reg.values()]
            if not free:
                raise HTTPException(409, f"all {len(SLOTS)} slots used; DELETE a task first")
            program = free[0]
        source = re.sub(r"^/PROG\s+\S+", f"/PROG  {program}", source, count=1, flags=re.M)
        try:
            robot.upload(program, source)
        except UnicodeEncodeError:
            raise HTTPException(422, "source must be plain ASCII")
        except ftplib.error_perm as e:  # e.g. MEMO-015: program still selected on the pendant
            raise HTTPException(409, f"controller refused the upload ({e}); on the pendant abort and select another program")
        f = _source_file(program)
        f.parent.mkdir(exist_ok=True)
        f.write_text(source)
        if program in SLOTS:
            _save_registry({**reg, name: program})
    # Load errors (ASBN-*) only show up in the alarms: the caller must read them before running.
    return {"name": name, "program": program, "alarms": robot.alarms(3)}


@app.delete("/tasks/{name}")
def delete_task(name: str):
    """Free the slot of an uploaded task. The program stays on the controller until the slot is reused."""
    name = name.upper()
    with _lock:
        reg = _registry()
        if name not in reg:
            raise HTTPException(404, f"no uploaded task {name} (built-in tasks cannot be deleted)")
        _source_file(reg[name]).unlink(missing_ok=True)
        _save_registry({k: v for k, v in reg.items() if k != name})
    return {"deleted": name}


def _worker(program: str):
    try:
        robot.run(program)
        _run.update(state="done", error=None)
    except Exception as e:  # the thread must report, never die silently
        _run.update(state="error", error=f"{type(e).__name__}: {e}")


@app.post("/tasks/{name}/run", status_code=202)
def run_task(name: str):
    """Start the task and return at once; poll GET /run. The arm moves: only call this when the cell is clear."""
    name = name.upper()
    program = _program(name)
    if not program:
        raise HTTPException(404, f"no task {name}")
    with _lock:
        if _run["state"] == "running":
            raise HTTPException(409, f"{_run['task']} is still running")
        robot.check_ready()  # fail now with 409 instead of in the background
        _run.update(task=name, state="running", error=None)
        threading.Thread(target=_worker, args=(program,), daemon=True).start()
    return _run


@app.get("/run")
def run_state():
    return _run
