import { useEffect, useState } from "react";
import type { RobotArmQueueItem } from "../types/robotArm";

export function useNow(intervalMs = 1000): number {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), intervalMs);
        return () => clearInterval(id);
    }, [intervalMs]);
    return now;
}

export interface TaskProgressInfo {
    percent: number;
    remaining: number;
}

export function calculateTaskProgress(
    item: RobotArmQueueItem,
    nowMs: number,
    pausedMs = 0,
): TaskProgressInfo | null {
    if (!item.startedAt) return null;
    const until = item.status === "paused" ? Date.parse(item.updatedAt) : nowMs;
    const elapsed = Math.max(0, Math.floor((until - Date.parse(item.startedAt) - pausedMs) / 1000));
    const percent =
        item.estimatedDuration > 0 ? Math.min(100, Math.round((elapsed / item.estimatedDuration) * 100)) : 100;
    return { percent, remaining: item.estimatedDuration - elapsed };
}

export function useTaskProgress(item: RobotArmQueueItem, pausedMs = 0): TaskProgressInfo | null {
    const now = useNow();
    return calculateTaskProgress(item, now, pausedMs);
}
