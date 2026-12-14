import type { PrintJob, PrinterSummary, RobotArm, RobotArmQueueItem } from "../types/robotArm";

export function makeArm(overrides: Partial<RobotArm> = {}): RobotArm {
    return {
        id: 1,
        name: "Arm Test",
        brand: "Universal Robots",
        model: "UR5e",
        serialNumber: "UR5E-TEST",
        firmwareVersion: "1.0.0",
        ipAddress: "127.0.0.1",
        location: "Lab A",
        connectionStatus: "connected",
        operationalStatus: "idle",
        lastSeenAt: "2026-11-18T10:00:00Z",
        createdAt: "2026-11-01T09:00:00Z",
        updatedAt: "2026-11-18T10:00:00Z",
        ...overrides,
    };
}

export function makeItem(overrides: Partial<RobotArmQueueItem> = {}): RobotArmQueueItem {
    return {
        id: 1,
        robotArmId: 1,
        printJobId: null,
        printerId: null,
        taskType: "pick_and_place",
        status: "queued",
        priority: "normal",
        quantity: 1,
        estimatedDuration: 300,
        startedAt: null,
        completedAt: null,
        createdAt: "2026-11-18T08:00:00Z",
        updatedAt: "2026-11-18T08:00:00Z",
        ...overrides,
    };
}

export const printer: PrinterSummary = { id: 7, name: "Printer 7", model: "Form 3", status: "idle", location: "Lab A" };

export const job = { id: 3, fileName: "kubus.stl" } as PrintJob;
