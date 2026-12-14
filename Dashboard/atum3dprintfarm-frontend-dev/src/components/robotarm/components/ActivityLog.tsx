import type { ReactNode } from "react";
import { Ban, CheckCircle2, Pause, Play, Plus, Trash2, XCircle } from "lucide-react";
import { describeTask, formatDateTime } from "../lib/robotArmData";
import type { ActivityEvent, ActivityEventKind, BadgeTone } from "../types/robotArm";

const eventConfig: Record<ActivityEventKind, { label: string; icon: ReactNode; tone: BadgeTone }> = {
    created: { label: "Taak toegevoegd", icon: <Plus className="w-4 h-4" />, tone: "info" },
    started: { label: "Taak gestart", icon: <Play className="w-4 h-4" />, tone: "success" },
    paused: { label: "Taak gepauzeerd", icon: <Pause className="w-4 h-4" />, tone: "warning" },
    resumed: { label: "Taak hervat", icon: <Play className="w-4 h-4" />, tone: "success" },
    completed: { label: "Taak voltooid", icon: <CheckCircle2 className="w-4 h-4" />, tone: "success" },
    failed: { label: "Taak mislukt", icon: <XCircle className="w-4 h-4" />, tone: "danger" },
    cancelled: { label: "Taak geannuleerd", icon: <Ban className="w-4 h-4" />, tone: "neutral" },
    removed: { label: "Taak verwijderd", icon: <Trash2 className="w-4 h-4" />, tone: "muted" },
};

interface ActivityLogProps {
    events: ActivityEvent[];
}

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
                            className={`ra-icon-bubble ra-tone-${config.tone} flex shrink-0 items-center justify-center w-8 h-8 rounded-full`}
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
