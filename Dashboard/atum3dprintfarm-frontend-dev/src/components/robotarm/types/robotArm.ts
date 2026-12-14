export type RobotArmOperationalStatus = "idle" | "active" | "paused" | "error";
export type RobotArmConnectionStatus = "connected" | "disconnected" | "error";

export interface RobotArm {
    id: number;
    name: string;
    brand: string;
    model: string;
    serialNumber: string;
    firmwareVersion: string;
    ipAddress: string;
    location: string;
    connectionStatus: RobotArmConnectionStatus;
    operationalStatus: RobotArmOperationalStatus;
    lastSeenAt: string | null;
    createdAt: string | null;
    updatedAt: string | null;
}

export type RobotArmTaskType =
    | "pick_and_place"
    | "build_platform_swap"
    | "resin_cartridge_replace"
    | "emergency_stop_recovery";
export type RobotArmQueueStatus = "queued" | "active" | "paused" | "completed" | "failed" | "cancelled";
export type RobotArmQueuePriority = "low" | "normal" | "high";

export interface RobotArmQueueItem {
    id: number;
    robotArmId: number;
    printJobId: number | null;
    printerId: number | null;
    taskType: RobotArmTaskType;
    status: RobotArmQueueStatus;
    priority: RobotArmQueuePriority;
    quantity: number;
    estimatedDuration: number;
    startedAt: string | null;
    completedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export type PrintJobStatus = "queued" | "printing" | "paused" | "completed" | "failed" | "cancelled";

export interface PrintJob {
    id: number;
    printerId: number | null;
    userId: number | null;
    fileName: string;
    filePath: string;
    fileSize: string;
    status: PrintJobStatus;
    progress: number | null;
    timeRemaining: string | null;
    timeElapsed: string | null;
    startedAt: string | null;
    completedAt: string | null;
    queuePosition: number | null;
    estimatedTime: string | null;
    material: string | null;
    currentLayer: number | null;
    totalLayers: number | null;
    volume: number | null;
    createdAt: string;
    updatedAt: string;
}

export interface PrinterSummary {
    id: number;
    name: string;
    model: string;
    status: string;
    location: string;
}

export interface RobotArmData {
    robotArms: RobotArm[];
    printers: PrinterSummary[];
    printJobs: PrintJob[];
    robotArmQueue: RobotArmQueueItem[];
}

export type BadgeTone = "success" | "neutral" | "warning" | "danger" | "info" | "muted";

export interface Badge {
    label: string;
    tone: BadgeTone;
}

export interface Lookups {
    jobsById: Map<number, PrintJob>;
    printersById: Map<number, PrinterSummary>;
}

export interface QueueEntry {
    item: RobotArmQueueItem;
    job: PrintJob | undefined;
    printer: PrinterSummary | undefined;
}

export interface QueueRow extends QueueEntry {
    id: number;
    armName?: string;
}

export type ActivityEventKind =
    | "created"
    | "started"
    | "paused"
    | "resumed"
    | "completed"
    | "failed"
    | "cancelled"
    | "removed";

export interface ActivityEvent {
    id: string;
    kind: ActivityEventKind;
    timestamp: string;
    entry: QueueEntry;
}

export interface ArmRow {
    id: number;
    arm: RobotArm;
    currentTask: QueueEntry | undefined;
    upcoming: QueueEntry[];
    history: QueueEntry[];
    doneCount: number;
    totalCount: number;
}

export interface NewTaskInput {
    robotArmId: number;
    file: File;
    printerId: number;
    quantity: number;
    priority: RobotArmQueuePriority;
}
