import type {
    ActivityEvent,
    ActivityEventKind,
    ArmRow,
    Badge,
    Lookups,
    PrintJob,
    PrinterSummary,
    QueueEntry,
    QueueRow,
    RobotArm,
    RobotArmOperationalStatus,
    RobotArmQueueItem,
    RobotArmQueuePriority,
    RobotArmQueueStatus,
    RobotArmTaskType,
} from "../types/robotArm";

export const statusConfig: Record<RobotArmOperationalStatus, Badge> = {
    active: { label: "Actief", tone: "success" },
    idle: { label: "Inactief", tone: "neutral" },
    paused: { label: "Gepauzeerd", tone: "warning" },
    error: { label: "Fout", tone: "danger" },
};

export const queueStatusConfig: Record<RobotArmQueueStatus, Badge> = {
    queued: { label: "In wachtrij", tone: "info" },
    active: { label: "Bezig", tone: "success" },
    paused: { label: "Gepauzeerd", tone: "warning" },
    completed: { label: "Voltooid", tone: "neutral" },
    failed: { label: "Mislukt", tone: "danger" },
    cancelled: { label: "Geannuleerd", tone: "muted" },
};

export const priorityConfig: Record<RobotArmQueuePriority, Badge> = {
    high: { label: "Hoog", tone: "danger" },
    normal: { label: "Normaal", tone: "neutral" },
    low: { label: "Laag", tone: "muted" },
};

export const taskTypeLabels: Record<RobotArmTaskType, string> = {
    pick_and_place: "Pick & Place",
    build_platform_swap: "Bouwplaat wisselen",
    resin_cartridge_replace: "Resincartridge vervangen",
    emergency_stop_recovery: "Herstel na noodstop",
};

export const priorityRank: Record<RobotArmQueuePriority, number> = { high: 0, normal: 1, low: 2 };

export const finishedStatuses: readonly RobotArmQueueStatus[] = ["completed", "failed", "cancelled"];

export function isFinished(item: RobotArmQueueItem): boolean {
    return finishedStatuses.includes(item.status);
}

export function createLookups(jobs: PrintJob[], printers: PrinterSummary[]): Lookups {
    return {
        jobsById: new Map(jobs.map((j) => [j.id, j])),
        printersById: new Map(printers.map((p) => [p.id, p])),
    };
}

export function toEntry(item: RobotArmQueueItem, lookups: Lookups): QueueEntry {
    return {
        item,
        job: item.printJobId != null ? lookups.jobsById.get(item.printJobId) : undefined,
        printer: item.printerId != null ? lookups.printersById.get(item.printerId) : undefined,
    };
}

export function toQueueRows(entries: QueueEntry[], armName?: string): QueueRow[] {
    return entries.map((entry) => ({ ...entry, id: entry.item.id, armName }));
}

export function queueForArm(queue: RobotArmQueueItem[], armId: number): RobotArmQueueItem[] {
    return queue.filter((q) => q.robotArmId === armId);
}

export function findCurrentTask(queue: RobotArmQueueItem[]): RobotArmQueueItem | undefined {
    return queue.find((q) => q.status === "active") ?? queue.find((q) => q.status === "paused");
}

export function deriveOperationalStatus(
    reported: RobotArmOperationalStatus,
    current: RobotArmQueueItem | undefined,
): RobotArmOperationalStatus {
    if (reported === "error") return "error";
    if (!current) return "idle";
    return current.status === "paused" ? "paused" : "active";
}

export function sortUpcoming(queue: RobotArmQueueItem[]): RobotArmQueueItem[] {
    return queue
        .filter((q) => q.status === "queued")
        .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority] || a.createdAt.localeCompare(b.createdAt));
}

export function sortHistory(queue: RobotArmQueueItem[]): RobotArmQueueItem[] {
    return queue
        .filter(isFinished)
        .sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt));
}

export function buildRow(arm: RobotArm, queue: RobotArmQueueItem[], lookups: Lookups): ArmRow {
    const current = findCurrentTask(queue);
    const relevant = queue.filter((q) => q.status !== "cancelled");
    return {
        id: arm.id,
        arm: { ...arm, operationalStatus: deriveOperationalStatus(arm.operationalStatus, current) },
        currentTask: current ? toEntry(current, lookups) : undefined,
        upcoming: sortUpcoming(queue).map((q) => toEntry(q, lookups)),
        history: sortHistory(queue).map((q) => toEntry(q, lookups)),
        doneCount: relevant.filter((q) => q.status === "completed").length,
        totalCount: relevant.length,
    };
}

export function buildActivityLog(queue: RobotArmQueueItem[], lookups: Lookups): ActivityEvent[] {
    const events: ActivityEvent[] = [];
    for (const item of queue) {
        const entry = toEntry(item, lookups);
        const push = (kind: ActivityEventKind, timestamp: string | null) => {
            if (timestamp) events.push({ id: `${item.id}-${kind}`, kind, timestamp, entry });
        };
        push("created", item.createdAt);
        push("started", item.startedAt);
        if (item.status === "paused") push("paused", item.updatedAt);
        if (isFinished(item)) push(item.status as ActivityEventKind, item.completedAt ?? item.updatedAt);
    }
    return sortNewestFirst(events);
}

export function sortNewestFirst<T extends { timestamp: string }>(events: T[]): T[] {
    return [...events].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function actualDuration(item: RobotArmQueueItem): number | null {
    if (!item.startedAt || !item.completedAt) return null;
    return Math.max(0, Math.round((Date.parse(item.completedAt) - Date.parse(item.startedAt)) / 1000));
}

export function describeTask(entry: QueueEntry | undefined): string {
    if (!entry) return "—";
    const label = taskTypeLabels[entry.item.taskType];
    return entry.job ? `${label} — ${entry.job.fileName}` : label;
}

export function formatDuration(seconds: number): string {
    if (seconds <= 0) return "onbekend";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h) return `${h}u ${m}m`;
    return s ? `${m}m ${s}s` : `${m}m`;
}

export function formatTime(iso: string | null): string {
    if (!iso) return "—";
    return new Date(iso).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
}

export function formatDateTime(iso: string | null): string {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("nl-NL", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export function formatDate(iso: string | null): string {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("nl-NL", { year: "numeric", month: "2-digit", day: "2-digit" });
}
