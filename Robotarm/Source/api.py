from fastapi import FastAPI
from Robotarm import FanucRobot
from RobotarmController import RobotArmController
from Rack import Rack
from collections import deque
import threading

job_queue = deque()

app = FastAPI()

robot = FanucRobot("10.0.6.10")
cleanRack = Rack()
usedRack = Rack()
controller = RobotArmController(job_queue, robot, cleanRack, usedRack)
worker_thread = threading.Thread(
    target=controller.process_queue,
    daemon=True
)

worker_thread.start()


@app.get("/")
def root():
    return {"status": "online"}


@app.get("/status")
def status():
    return {
        "dispatcher_running": robot.dispatcher_running(),
        "joints": robot.joints(),
        "req": robot.get_reg(robot.REQ),
        "busy": robot.get_reg(robot.BUSY),
        "alarms": robot.alarms(),
    }


@app.post("/printer_done/{printer}")
def printer_done(printer: int):
    job_queue.append(("remove_used_plate", printer))
    job_queue.append(("add_clean_plate", printer))

@app.post("/newPlate/{printer}")
def newPlate(printer: int):
    job_queue.append(("add_clean_plate", printer))

@app.post("/pause")
def pause():
    job_queue.appendleft("pause")

@app.post("/unpause")
def unpause():
    job_queue.appendleft("unpause")

@app.post("/clearRack/{rack}")
def clearrack(rack):
    if rack == "clean":
        cleanRack.clearUsedSpots()
    elif rack == "used":
        usedRack.clearUsedSpots()
