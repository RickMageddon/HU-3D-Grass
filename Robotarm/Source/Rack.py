class Rack:
    def __init__(self):
        self.RACKSPOTS = {1 : [1,2], 2: [3, 4]}
        self.USEDSPOTS = set()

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
