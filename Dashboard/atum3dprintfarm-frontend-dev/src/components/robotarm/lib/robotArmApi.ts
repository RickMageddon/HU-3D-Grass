import { API_BASE_URL } from "../../../lib/api";
import type {
    NewTaskInput,
    PrintJob,
    PrinterSummary,
    RobotArm,
    RobotArmData,
    RobotArmQueueItem,
    RobotArmQueueStatus,
} from "../types/robotArm";

export class ApiError extends Error {
    readonly status: number | undefined;

    constructor(message: string, status?: number) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
    let res: Response;
    try {
        res = await fetch(`${API_BASE_URL}${path}`, init);
    } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") throw err;
        throw new ApiError("Server niet bereikbaar");
    }
    if (!res.ok) throw new ApiError(`${init?.method ?? "GET"} ${path} mislukt (HTTP ${res.status})`, res.status);
    return (res.status === 204 ? undefined : await res.json()) as T;
}

function sendJson(method: string, body: unknown): RequestInit {
    return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

export async function loadRobotArmData(signal?: AbortSignal): Promise<RobotArmData> {
    const [robotArms, robotArmQueue, printJobs, printers] = await Promise.all([
        request<RobotArm[]>("/robot-arms", { signal }),
        request<RobotArmQueueItem[]>("/robot-arm-queue", { signal }),
        request<PrintJob[]>("/print-jobs", { signal }),
        request<PrinterSummary[]>("/printers", { signal }),
    ]);
    return { robotArms, robotArmQueue, printJobs, printers };
}

export function updateQueueItemStatus(id: number, status: RobotArmQueueStatus): Promise<RobotArmQueueItem> {
    return request(`/robot-arm-queue/${id}`, sendJson("PATCH", { status }));
}

export function deleteQueueItem(id: number): Promise<void> {
    return request(`/robot-arm-queue/${id}`, { method: "DELETE" });
}

export function createQueueItem(input: NewTaskInput): Promise<{ item: RobotArmQueueItem; job: PrintJob }> {
    const body = new FormData();
    body.append("robotArmId", String(input.robotArmId));
    body.append("file", input.file);
    body.append("printerId", String(input.printerId));
    body.append("quantity", String(input.quantity));
    body.append("priority", input.priority);
    return request("/robot-arm-queue", { method: "POST", body });
}
