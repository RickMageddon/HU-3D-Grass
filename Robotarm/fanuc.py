"""Control the FANUC R-30iA from a PC or Raspberry Pi. See README.md.

How it works: the TP program PI_DISP runs on the controller and waits for a
number in R[100]. This script writes that number over the controller's web
server, PI_DISP CALLs the matching program, then sets R[100] back to 0.
Telnet KCL logs in but does not answer commands on this controller, and HTTP
KCL refuses RUN (HOST-238 Protected KCL command), hence the register handshake.

Use it as a library (`FanucRobot("10.0.6.10").run("PRINTER1")`, as api.py does)
or run `python3 fanuc.py -h` for the commands.
"""
import argparse
import ftplib
import http.client
import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path


class FanucRobot:
    REQ, BUSY = 100, 101  # R[100] = requested program, R[101] = program running
    # Must match the IF lines in PI_DISP.LS.
    PROGRAMS = {"PI_PING": 1, "TEST": 2, "CLAUDE_J6": 3,
                "PRINTER1": 4, "PRINTER2": 5, "PRINTER3": 6, "SHELVE": 7, "PI_MOVE": 9,
                **{f"TASK{i}": 9 + i for i in range(1, 26)}}  # TASK1..25: free slots for api.py uploads
    SLOTS = [p for p in PROGRAMS if p.startswith("TASK")]  # PI_DISP.LS needs one IF line per slot
    MOVE_SPEED, MOVE_JOINTS = 110, 111  # PI_MOVE reads speed % from R[110], J1..J6 from R[111..116]

    # Our own joint limits in degrees (J1..J6), checked before every move() call.
    # Must lie inside the controller's axis limits ($PARAM_GROUP[1].$UPPERLIMS/$LOWERLIMS):
    # J1 ±170, J2 -90..160, J3 -170..285, J4 ±200, J5 ±140, J6 ±450.
    # Start tight around the work area and widen as the cell is cleared.
    JOINT_LIMITS = [(-170, 170), (-90, 160), (-170, 285), (-200, 200), (-140, 140), (-450, 450)]
    MAX_SPEED = 30  # percent; T1 caps real speed at 250 mm/s regardless

    def __init__(self, robot_ip: str | None = None):
        self.robot = robot_ip or os.environ.get("FANUC_IP", "10.0.6.10")
        self.poses_file = Path(__file__).with_name("poses.json")

    def _get(self, path: str, timeout: float = 5, tries: int = 3) -> str:
        # Retries are safe: every request is a read or an idempotent register write.
        for attempt in range(tries):
            try:
                with urllib.request.urlopen(f"http://{self.robot}{path}", timeout=timeout) as r:
                    return re.sub(r"<[^>]*>", "", r.read().decode("latin-1"))
            except (OSError, http.client.HTTPException):
                if attempt == tries - 1:
                    raise
                time.sleep(0.5)

    def kcl(self, command: str) -> str:
        """Run an unprotected KCL command (e.g. SHOW VAR $VERSION) and return its output."""
        text = self._get("/KCL/" + urllib.parse.quote(command))
        if "Protected KCL command" in text:
            raise PermissionError(f"controller refuses KCL command over HTTP: {command}")
        return text.split("Time:", 1)[-1].split("\n", 1)[-1].strip()

    def get_reg(self, n: int) -> float:
        m = re.search(rf"^\s*\[{n}\]\s*=\s*(-?[\d.]+)", self._get("/MD/NUMREG.VA"), re.M)
        if not m:
            raise ValueError(f"R[{n}] not found")
        return float(m.group(1))

    def set_reg(self, n: int, value: int) -> None:
        self._get(f"/KAREL/ComSet?sValue={int(value)}&sIndx={n}&sRealFlag=-1&sFc=2")

    def joints(self) -> list[float]:
        return [float(v) for v in re.findall(r"Joint\s+\d:\s*(-?[\d.]+)", self._get("/MD/CURPOS.DG"))[:6]]

    def alarms(self, count: int = 5) -> list[str]:
        lines = re.findall(r'^\s*\d+"\s*([^"]+)"\s*([^"]+)"', self._get("/MD/ERRALL.LS"), re.M)
        return [f"{t.strip()}  {msg.strip()}" for t, msg in lines[:count]]

    def dispatcher_running(self) -> bool:
        return bool(re.search(r"PI_DISP\s+RUNNING", self._get("/MD/PRGSTATE.DG")))

    def check_ready(self) -> None:
        if not self.dispatcher_running():
            raise RuntimeError("PI_DISP is not running on the controller; start it on the pendant first")
        if self.get_reg(self.REQ) != 0 or self.get_reg(self.BUSY) != 0:
            raise RuntimeError("PI_DISP is busy with another program")

    def run(self, name: str, timeout: float = 600) -> None:
        """Ask PI_DISP to run program `name` and block until it has finished."""
        number = self.PROGRAMS.get(name.upper())
        if number is None:
            raise ValueError(f"{name} is not in PROGRAMS (and PI_DISP.LS): {sorted(self.PROGRAMS)}")
        self.check_ready()
        self.set_reg(self.REQ, number)
        deadline = time.monotonic() + timeout
        while self.get_reg(self.REQ) != 0:
            if time.monotonic() > deadline:
                raise TimeoutError(f"{name} did not finish within {timeout:.0f} s; check the pendant")
            if not self.dispatcher_running():
                raise RuntimeError(f"PI_DISP stopped while running {name}: {self.alarms(3)}")
            time.sleep(0.3)

    def check_target(self, target: list[float], speed: float) -> None:
        """Raise ValueError if the target or speed is outside our limits."""
        if len(target) != 6:
            raise ValueError(f"need 6 joint angles, got {len(target)}")
        for i, (value, (lo, hi)) in enumerate(zip(target, self.JOINT_LIMITS), 1):
            if not lo <= value <= hi:
                raise ValueError(f"J{i}={value} outside limit [{lo}, {hi}]")
        if not 1 <= speed <= self.MAX_SPEED:
            raise ValueError(f"speed {speed}% outside 1..{self.MAX_SPEED}%")

    def programs(self) -> list[str]:
        """Names of all TP programs on the controller."""
        return re.findall(r"^(\S+)\s+\.TP\s", self.kcl("DIRECTORY MD:*.TP"), re.M)

    def upload(self, program: str, source: str) -> None:
        """Upload `source` (.LS text) to the controller as `program` (FTP root, anonymous)."""
        with ftplib.FTP(self.robot, timeout=10) as ftp:
            ftp.login()
            ftp.storbinary(f"STOR {program}.LS", io.BytesIO(source.encode("ascii")))

    def move(self, target: list[float], speed: float = 10, timeout: float = 600) -> None:
        """Joint-move to J1..J6 (degrees) via PI_MOVE, after checking JOINT_LIMITS."""
        self.check_target(target, speed)
        self.check_ready()  # never change the targets while a move may be reading them
        for i, value in enumerate(target):
            self._get(f"/KAREL/ComSet?sValue={value:.3f}&sIndx={self.MOVE_JOINTS + i}&sRealFlag=1&sFc=2")
        self.set_reg(self.MOVE_SPEED, round(speed))
        written = [self.get_reg(self.MOVE_JOINTS + i) for i in range(6)]
        if any(abs(w - t) > 0.01 for w, t in zip(written, target)):
            raise RuntimeError(f"register write mismatch: wrote {target}, read back {written}")
        self.run("PI_MOVE", timeout)

    def jog(self, joint: int, delta: float, speed: float = 10) -> None:
        """Move one joint (1..6) by `delta` degrees from where it is now."""
        if not 1 <= joint <= 6:
            raise ValueError("joint must be 1..6")
        target = self.joints()
        target[joint - 1] += delta
        self.move(target, speed)

    def load_poses(self) -> dict[str, list[float]]:
        return json.loads(self.poses_file.read_text()) if self.poses_file.exists() else {}

    def save_pose(self, name: str) -> list[float]:
        """Store the current joint angles under `name` in poses.json."""
        poses = self.load_poses()
        poses[name] = self.joints()
        self.poses_file.write_text(json.dumps(poses, indent=2) + "\n")
        return poses[name]

    def goto(self, name: str, speed: float = 10) -> None:
        poses = self.load_poses()
        if name not in poses:
            raise ValueError(f"no pose {name!r} in {self.poses_file.name}: {sorted(poses)}")
        self.move(poses[name], speed)


def main(argv: list[str]) -> int:
    p = argparse.ArgumentParser(prog="fanuc.py", description="Control the FANUC arm via PI_DISP.")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("status", help="dispatcher state, registers, joints, alarms")
    sub.add_parser("watch", help="live joint angles (Ctrl-C to stop)")
    sub.add_parser("programs", help="list TP programs on the controller")
    sub.add_parser("alarms", help="last 10 alarms")
    sub.add_parser("poses", help="list saved poses")
    sub.add_parser("run", help="run a program listed in PROGRAMS").add_argument("name")
    m = sub.add_parser("move", help="joint move to absolute angles")
    m.add_argument("angles", type=float, nargs=6, metavar="J")
    j = sub.add_parser("jog", help="move one joint by a relative amount")
    j.add_argument("joint", type=int)
    j.add_argument("delta", type=float)
    sub.add_parser("save", help="save the current position as a named pose").add_argument("name")
    sub.add_parser("goto", help="move to a saved pose").add_argument("name")
    for cmd in (m, j, sub.choices["goto"]):
        cmd.add_argument("--speed", type=float, default=10,
                         help=f"percent, 1..{FanucRobot.MAX_SPEED} (default 10)")
    a = p.parse_args(argv)
    r = FanucRobot()

    try:
        if a.cmd == "status":
            print("version   :", r.kcl("SHOW VAR $VERSION").splitlines()[-1].strip())
            print("dispatcher:", "RUNNING" if r.dispatcher_running() else "not running")
            print(f"R[{r.REQ}]/R[{r.BUSY}]:", r.get_reg(r.REQ), r.get_reg(r.BUSY))
            print("joints    :", r.joints())
            print("alarms    :", *r.alarms(), sep="\n  ")
        elif a.cmd == "watch":
            while True:
                print(" ".join(f"{v:8.2f}" for v in r.joints()), end="\r", flush=True)
                time.sleep(0.1)
        elif a.cmd == "programs":
            print(*r.programs(), sep="\n")
        elif a.cmd == "alarms":
            print(*r.alarms(10), sep="\n")
        elif a.cmd == "poses":
            for name, pose in r.load_poses().items():
                print(f"{name:15}", pose)
        elif a.cmd == "run":
            r.run(a.name)
            print(f"{a.name} finished")
        elif a.cmd == "move":
            r.move(a.angles, a.speed)
            print("arrived at", r.joints())
        elif a.cmd == "jog":
            r.jog(a.joint, a.delta, a.speed)
            print("arrived at", r.joints())
        elif a.cmd == "save":
            print(f"saved {a.name}:", r.save_pose(a.name))
        elif a.cmd == "goto":
            r.goto(a.name, a.speed)
            print("arrived at", r.joints())
    except KeyboardInterrupt:
        print()
    except (OSError, ValueError, RuntimeError, TimeoutError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
