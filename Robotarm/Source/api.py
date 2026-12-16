from fastapi import FastAPI
from Robotarm import FanucRobot
from RobotarmController import RobotarmController
from Rack import Rack
from collections import deque
import threading
from robotarm_test import RobotarmTester

job_queue = deque()

app = FastAPI()

robot = FanucRobot("192.168.50.25")
# 192.168.50.25
# robot = RobotarmTester()
cleanRack = Rack()
usedRack = Rack()
controller = RobotarmController(job_queue, robot, cleanRack, usedRack)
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

@app.get("/paused")
def paused():
    return controller.paused

@app.get("/lastError")
def lastError():
    return controller.getLastError()

@app.get("/emptyPrinters")
def emptyPrinters():
    return controller.getEmptyPrinters()

@app.get("/getQueue")
def getQueue():
    return controller.getQueue()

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
    print(job_queue)

@app.post("/unpause")
def unpause():
    job_queue.appendleft("unpause")
    print(job_queue)

@app.post("/clearRack/{rack}")
def clearrack(rack):
    if rack == "clean":
        cleanRack.clearUsedSpots()
    elif rack == "used":
        usedRack.clearUsedSpots()
