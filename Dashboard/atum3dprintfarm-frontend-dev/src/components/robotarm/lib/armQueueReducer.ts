import type {
    ActivityEventKind,
    NewTaskInput,
    PrintJob,
    RobotArmQueueItem,
    RobotArmQueueStatus,
} from "../types/robotArm";

export interface LocalEvent {
    id: string;
    kind: ActivityEventKind;
    timestamp: string;
    item: RobotArmQueueItem;
}

export interface ArmQueueState {
    queue: RobotArmQueueItem[];
    jobs: PrintJob[];
    pausedMsByTask: Record<number, number>;
    localEvents: LocalEvent[];
}

export type ArmQueueAction =
    | { type: "taskUpdated"; item: RobotArmQueueItem; kind: ActivityEventKind; now: string }
    | { type: "taskAdded"; item: RobotArmQueueItem; job: PrintJob; now: string }
    | { type: "taskRemoved"; id: number; now: string };

export type ControlAction = "pause" | "resume" | "stop";

export const controlTransitions: Record<ControlAction, { status: RobotArmQueueStatus; kind: ActivityEventKind }> = {
    pause: { status: "paused", kind: "paused" },
    resume: { status: "active", kind: "resumed" },
    stop: { status: "cancelled", kind: "cancelled" },
};

export function initArmQueueState(queue: RobotArmQueueItem[], jobs: PrintJob[]): ArmQueueState {
    return { queue, jobs, pausedMsByTask: {}, localEvents: [] };
}

export function applyControlAction(item: RobotArmQueueItem, action: ControlAction, now: string): RobotArmQueueItem {
    const { status } = controlTransitions[action];
    return { ...item, status, updatedAt: now, ...(action === "stop" && { completedAt: now }) };
}

export function createLocalTask(
    input: NewTaskInput,
    tempId: number,
    now: string,
): { item: RobotArmQueueItem; job: PrintJob } {
    const job: PrintJob = {
        id: tempId,
        printerId: input.printerId,
        userId: null,
        fileName: input.file.name,
        filePath: "",
        fileSize: String(input.file.size),
        status: "queued",
        progress: null,
        timeRemaining: null,
        timeElapsed: null,
        startedAt: null,
        completedAt: null,
        queuePosition: null,
        estimatedTime: null,
        material: null,
        currentLayer: null,
        totalLayers: null,
        volume: null,
        createdAt: now,
        updatedAt: now,
    };
    const item: RobotArmQueueItem = {
        id: tempId,
        robotArmId: input.robotArmId,
        printJobId: tempId,
        printerId: input.printerId,
        taskType: "pick_and_place",
        status: "queued",
        priority: input.priority,
        quantity: input.quantity,
        estimatedDuration: 0,
        startedAt: null,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
    };
    return { item, job };
}

export function armQueueReducer(state: ArmQueueState, action: ArmQueueAction): ArmQueueState {
    switch (action.type) {
        case "taskUpdated": {
            const previous = state.queue.find((i) => i.id === action.item.id);
            if (!previous) return state;
            let { pausedMsByTask } = state;
            if (action.kind === "resumed" && previous.status === "paused") {
                const pausedFor = Math.max(0, Date.parse(action.now) - Date.parse(previous.updatedAt));
                pausedMsByTask = { ...pausedMsByTask, [previous.id]: (pausedMsByTask[previous.id] ?? 0) + pausedFor };
            }
            return {
                ...state,
                queue: state.queue.map((i) => (i.id === action.item.id ? action.item : i)),
                pausedMsByTask,
                localEvents: [localEvent(action.item, action.kind, action.now), ...state.localEvents],
            };
        }
        case "taskAdded":
            return {
                ...state,
                queue: [...state.queue, action.item],
                jobs: [...state.jobs, action.job],
                localEvents: [localEvent(action.item, "created", action.now), ...state.localEvents],
            };
        case "taskRemoved": {
            const removed = state.queue.find((i) => i.id === action.id);
            if (!removed) return state;
            return {
                ...state,
                queue: state.queue.filter((i) => i.id !== action.id),
                localEvents: [localEvent(removed, "removed", action.now), ...state.localEvents],
            };
        }
    }
}

function localEvent(item: RobotArmQueueItem, kind: ActivityEventKind, now: string): LocalEvent {
    return { id: `local-${item.id}-${kind}-${now}`, kind, timestamp: now, item };
}
