import type { ReactNode } from "react";
import { Ban, CheckCircle2, Pause, Play, Plus, XCircle } from "lucide-react";
import { describeTask, formatDateTime } from "../lib/robotArmData";
import type { ActivityEventKind } from "../types/robotArm";
import type { ActivityLogProps } from "../types/robotArmProps";

const eventConfig: Record<ActivityEventKind, { label: string; icon: ReactNode; color: string; bg: string }> = {
    created: { label: "Taak toegevoegd", icon: <Plus className="w-4 h-4" />, color: "#1d4ed8", bg: "#eff6ff" },
    started: { label: "Taak gestart", icon: <Play className="w-4 h-4" />, color: "#15803d", bg: "#f0fdf4" },
    paused: { label: "Taak gepauzeerd", icon: <Pause className="w-4 h-4" />, color: "#b45309", bg: "#fffbeb" },
    resumed: { label: "Taak hervat", icon: <Play className="w-4 h-4" />, color: "#15803d", bg: "#f0fdf4" },
    completed: { label: "Taak voltooid", icon: <CheckCircle2 className="w-4 h-4" />, color: "#15803d", bg: "#f0fdf4" },
    failed: { label: "Taak mislukt", icon: <XCircle className="w-4 h-4" />, color: "#b91c1c", bg: "#fef2f2" },
    cancelled: { label: "Taak geannuleerd", icon: <Ban className="w-4 h-4" />, color: "#475569", bg: "#f1f5f9" },
};

export function ActivityLog({ events }: ActivityLogProps) {
    if (events.length === 0) {
        return <p className="p-6 text-sm text-slate-500">Nog geen activiteit</p>;
    }

    return (
        <ol className="flex flex-col">
            {events.map((event) => {
                const config = eventConfig[event.kind];
                return (
                    <li
                        key={event.id}
                        className="flex items-start gap-3 py-3 border-b border-slate-100 last:border-b-0"
                    >
                        <span
                            className="flex shrink-0 items-center justify-center w-8 h-8 rounded-full"
                            style={{ color: config.color, backgroundColor: config.bg }}
                        >
                            {config.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                            <div className="text-slate-900">{config.label}</div>
                            <div className="text-sm text-slate-500">
                                {describeTask(event.entry)}
                                {event.entry.printer && ` · ${event.entry.printer.name}`}
                            </div>
                        </div>
                        <time dateTime={event.timestamp} className="shrink-0 text-sm text-slate-500">
                            {formatDateTime(event.timestamp)}
                        </time>
                    </li>
                );
            })}
        </ol>
    );
}
