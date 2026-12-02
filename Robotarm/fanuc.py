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
import sys
import time

from Source.fanuc_robot import FanucRobot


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
