class Rack:
    def __init__(self):
        self.RACKSPOTS = {1 : [1,2,3], 2: [4, 5, 6]}
        self.USEDSPOTS = {1, 6}

    def getRackSpot(self, printer):
        spots = self.RACKSPOTS[printer]
        for spot in spots:
            if spot not in self.USEDSPOTS:
                return spot
        return -1
    
    def setRackSpotStatus(self, spot):
        self.USEDSPOTS.add(spot)

    def clearUsedSpots(self):
        self.USEDSPOTS.clear()
