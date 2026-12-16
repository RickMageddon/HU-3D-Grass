import time
class RobotarmController:
    def __init__(self, job_queue, robotarm, usedRack, cleanRack):
        self.job_queue = job_queue
        self.robotarm = robotarm
        self.usedRack = usedRack
        self.cleanRack = cleanRack
        self.paused = False
        self.lastError = ""
        self.emptyPrinters = set()

    def removeUsedPlate(self, printer):
        spot = self.usedRack.getRackSpot(printer)
        if spot == -1:
            # error
            self.lastError = f"Used rack printer {printer} full"
            print(self.lastError)
            if self.job_queue and self.job_queue[0] == ("add_clean_plate", printer):
                self.job_queue.popleft()
            return
        self.robotarm.run(f"PRINTER{printer}")
        self.robotarm.run("REMOVE")
        self.robotarm.run(f"USED{spot}")
        self.robotarm.run("PLACE")
        self.usedRack.setRackSpotStatus(spot)
        self.emptyPrinters.add(printer)
        print(self.emptyPrinters)

    def addNewPlate(self, printer):
        spot = self.cleanRack.getRackSpot(printer)
        if spot == -1:
            # error
            self.lastError = f"Clean rack printer {printer} empty"
            return
        if printer in self.emptyPrinters:
            self.robotarm.run(f"CLEAN{spot}")
            self.robotarm.run("REMOVE")
            self.cleanRack.setRackSpotStatus(spot)
            self.robotarm.run(f"PRINTER{printer}")
            self.robotarm.run(f"PLACE")
            self.emptyPrinters.remove(printer)
            print(self.emptyPrinters)
        else:
            self.robotarm.run("HOME")
            self.lastError = f"Printer {printer} not empty"
            print(self.lastError)

    def process_queue(self):
        while True:

            if len(self.job_queue) > 0:

                job = self.job_queue[0]
                match self.paused:
                    case False:
                        try: 
                            print(self.job_queue)
                            self.job_queue.popleft()
                            print(self.job_queue)
                            match job:
                                case ("remove_used_plate", printer):
                                    print("removing plate")
                                    self.removeUsedPlate(printer)

                                case ("add_clean_plate", printer):
                                    print("adding plate")
                                    self.addNewPlate(printer)

                                case ("pause"):
                                    self.robotarm.run("HOME")
                                    self.paused = True

                                case ("unpause"):
                                    self.paused = False
                        except Exception as e:
                            # Log error to printfarmmanager
                            print(e)
                            self.lastError = e
                            print(self.lastError)
                            self.robotarm.run("HOME")
                    case True:
                        if job == ("unpause"):
                            self.paused = False
                            self.job_queue.popleft()
                        elif job == ("pause"):
                            self.job_queue.popleft()
                if not self.job_queue:
                    try:
                        self.robotarm.run("HOME")
                    except Exception as e:
                        # Log error to printfarmmanager
                        print(e)
                        self.lastError = e
                        self.robotarm.run("HOME")
            time.sleep(0.1)

    def getLastError(self):
        return self.lastError

    def getEmptyPrinters(self):
        return self.emptyPrinters

    def getQueue(self):
        return self.job_queue
