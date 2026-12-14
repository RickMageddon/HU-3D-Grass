import { Wifi, WifiOff } from "lucide-react";
import { Progress } from "../../ui/progress";
import { useTaskProgress } from "../hooks/useTaskProgress";
import { formatDuration } from "../lib/robotArmData";
import type { Badge, RobotArmConnectionStatus, RobotArmQueueItem } from "../types/robotArm";

interface TaskProgressProps {
    item: RobotArmQueueItem;
    pausedMs?: number;
}

export function TaskProgress({ item, pausedMs }: TaskProgressProps) {
    const progress = useTaskProgress(item, pausedMs);
    if (!progress) return null;
    const { percent, remaining } = progress;
    return (
        <div className="w-full">
            <div className="flex justify-between gap-2 text-xs text-slate-600 mb-1">
                <span>{percent}%</span>
                <span>
                    {remaining > 0
                        ? `nog ~${formatDuration(remaining)}`
                        : `${formatDuration(-remaining)} over geschatte duur`}
                </span>
            </div>
            <Progress value={percent} />
        </div>
    );
}

interface BadgeLabelProps {
    badge: Badge;
    withDot?: boolean;
}

export function BadgeLabel({ badge, withDot = true }: BadgeLabelProps) {
    return (
        <span className={`ra-badge ra-tone-${badge.tone}`}>
            {withDot && <span className="ra-badge-dot" />}
            {badge.label}
        </span>
    );
}

interface ConnectionLabelProps {
    connection: RobotArmConnectionStatus;
}

export function ConnectionLabel({ connection }: ConnectionLabelProps) {
    const connected = connection === "connected";
    const Icon = connected ? Wifi : WifiOff;
    const label = connected ? "Verbonden" : connection === "error" ? "Verbindingsfout" : "Niet verbonden";
    return (
        <span className={`inline-flex items-center gap-1 text-sm ${connected ? "text-green-600" : "text-red-600"}`}>
            <Icon className="w-4 h-4" />
            {label}
        </span>
    );
}
