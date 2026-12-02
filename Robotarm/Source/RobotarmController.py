class RobotarmController:
    def __init__(self, job_queue, robotarm, usedRack, cleanRack):
        self.job_queue = job_queue
        self.robotarm = robotarm
        self.usedRack = usedRack
        self.cleanRack = cleanRack
        self.paused = False
        self.lastError = ""

    def removeUsedPlate(self, printer):
        self.robotarm.run(f"PRINTER{printer}")
        self.robotarm.run("REMOVE")
        spot = self.usedRack.getRackSpot(printer)
        if spot == -1:
            # error
            self.lastError = f"Used rack printer {printer} full"
            if self.job_queue and self.job_queue[0] == ("add_clean_plate", printer):
                self.job_queue.popleft()
            return
        self.robotarm.run(f"USED{spot}")
        self.robotarm.run("PLACE")
        self.usedRack.setRackSpotStatus(spot)

    def addNewPlate(self, printer):
        spot = self.cleanRack.getRackSpot(printer)
        if spot == -1:
            # error
            self.lastError = f"Clean rack printer {printer} empty"
            return
        self.robotarm.run(f"CLEAN{spot}")
        self.robotarm.run("REMOVE")
        self.cleanRack.setRackSpotStatus(spot)
        self.robotarm.run(f"PRINTER{printer}")
        self.robotarm.run(f"PLACE")

    def process_queue(self):
        while True:

            if len(self.job_queue) > 0:

                job = self.job_queue[0]
                match self.paused:
                    case False:
                        try: 
                            self.job_queue.popleft()
                            match job:
                                case ("remove_used_plate", printer):
                                    self.removeUsedPlate(printer)

                                case ("add_clean_plate", printer):
                                    self.addNewPlate(printer)

                                case ("pause",):
                                    self.paused = True
                                    self.robotarm.run("HOME")

                                case ("unpause",):
                                    self.paused = False
                        except Exception as e:
                            # Log error to printfarmmanager
                            self.lastError = e
                            self.paused = True
                    case True:
                        if job == ("unpause",):
                            self.paused = False
                            self.job_queue.popleft()
                        elif job == ("pause",):
                            self.job_queue.popleft()
                if not self.job_queue:
                    try:
                        self.robotarm.run("HOME")
                    except Exception as e:
                        # Log error to printfarmmanager
                        self.lastError = e
                        self.paused = True
            time.sleep(0.1)
