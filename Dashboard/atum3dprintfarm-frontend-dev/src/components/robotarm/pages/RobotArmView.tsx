import { useMemo, useState } from "react";
import { Activity, AlertTriangle, Bot, ChevronLeft, Cpu, Pause, Play, Square } from "lucide-react";
import { BadgeLabel, ConnectionLabel, TaskProgress } from "../components/RobotArmBadges";
import { AddTaskDialog } from "../components/AddTaskDialog";
import { ActivityLog } from "../components/ActivityLog";
import { ArmQueueTable, HistoryTable } from "../components/QueueTable";
import { SectionCard } from "../components/SectionCard";
import { Alert, AlertDescription, AlertTitle } from "../../ui/alert";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "../../ui/alert-dialog";
import { Button } from "../../ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/tabs";
import {
    buildActivityLog,
    buildRow,
    data,
    describeTask,
    formatDate,
    formatDateTime,
    formatDuration,
    queueForArm,
    queueStatusConfig,
    statusConfig,
    toEntry,
    toQueueRows,
} from "../lib/robotArmData";
import { useApiPrinters } from "../hooks/useApiPrinters";
import type {
    ActivityEvent,
    ActivityEventKind,
    RobotArmOperationalStatus,
    RobotArmQueueItem,
} from "../types/robotArm";
import type {
    ArmControlsProps,
    CurrentTaskCardProps,
    CurrentTaskDetailsProps,
    InfoRowProps,
    InfoTileProps,
    RobotArmViewProps,
} from "../types/robotArmProps";

const tabTriggerClass =
    "cursor-pointer px-3 transition-colors text-slate-600 hover:bg-slate-100 hover:text-[var(--brand-blue)] " +
    "data-[state=active]:bg-[var(--brand-blue)] data-[state=active]:text-white data-[state=active]:shadow-sm " +
    "data-[state=active]:hover:bg-[var(--brand-blue-hover)]";

function InfoRow({ label, children }: InfoRowProps) {
    return (
        <div className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt className="text-slate-600">{label}</dt>
            <dd className="text-slate-900 text-right">{children}</dd>
        </div>
    );
}

function InfoTile({ label, value }: InfoTileProps) {
    return (
        <div className="rounded-lg bg-slate-50 px-4 py-3">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="text-slate-900">{value}</div>
        </div>
    );
}

function CurrentTaskCard({ task, pausedMs }: CurrentTaskCardProps) {
    return (
        <SectionCard title="Huidige taak" icon={<Activity className="w-4 h-4 text-[var(--brand-blue)]" />}>
            {task ? (
                <CurrentTaskDetails task={task} pausedMs={pausedMs} />
            ) : (
                <p className="text-sm text-slate-500">Geen actieve taak</p>
            )}
        </SectionCard>
    );
}

function CurrentTaskDetails({ task, pausedMs }: CurrentTaskDetailsProps) {
    const { item, printer } = task;
    return (
        <div className="flex flex-col gap-4">
            <div>
                <div className="text-slate-900">{describeTask(task)}</div>
                <div className="text-xs text-slate-500">Printer: {printer?.name ?? "—"}</div>
            </div>
            <TaskProgress item={item} pausedMs={pausedMs} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InfoTile label="Gestart om" value={formatDateTime(item.startedAt)} />
                <InfoTile label="Geschatte duur" value={formatDuration(item.estimatedDuration)} />
            </div>
            <div>
                <BadgeLabel badge={queueStatusConfig[item.status]} withDot={false} />
            </div>
        </div>
    );
}

function ArmControls({ task, onPause, onResume, onStop }: ArmControlsProps) {
    const paused = task?.item.status === "paused";
    return (
        <div className="flex gap-2">
            {paused ? (
                <Button
                    variant="outline"
                    onClick={onResume}
                    className="cursor-pointer text-green-700 border-green-200 hover:text-green-800"
                >
                    <Play className="w-4 h-4" />
                    Hervat
                </Button>
            ) : (
                <Button
                    variant="outline"
                    onClick={onPause}
                    disabled={!task}
                    className="cursor-pointer text-[var(--brand-blue)] border-[var(--brand-blue-light)] hover:text-[var(--brand-blue-dark)]"
                >
                    <Pause className="w-4 h-4" />
                    Pauzeer
                </Button>
            )}
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button
                        variant="outline"
                        disabled={!task}
                        className="cursor-pointer text-red-600 border-red-200 hover:text-red-700"
                    >
                        <Square className="w-4 h-4" />
                        Stop
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Taak stoppen?</AlertDialogTitle>
                        <AlertDialogDescription>
                            De huidige taak ({describeTask(task)}) wordt geannuleerd en verplaatst naar de
                            taakgeschiedenis. Dit kan niet ongedaan worden gemaakt.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="cursor-pointer">Annuleren</AlertDialogCancel>
                        <AlertDialogAction onClick={onStop} className="cursor-pointer bg-red-600 hover:bg-red-700">
                            Stop taak
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

export const RobotArmView = ({ armId, onBack }: RobotArmViewProps) => {
    const baseArm = useMemo(() => data.robotArms.find((a) => a.id === armId), [armId]);
    const { printers, printersById, error: printersError } = useApiPrinters();

    const [queue, setQueue] = useState<RobotArmQueueItem[]>(() => queueForArm(armId));
    const [statusOverride, setStatusOverride] = useState<RobotArmOperationalStatus | null>(null);
    const [pausedMsByTask, setPausedMsByTask] = useState<Record<number, number>>({});
    const [localEvents, setLocalEvents] = useState<ActivityEvent[]>([]);

    const row = useMemo(() => {
        if (!baseArm) return undefined;
        const arm = statusOverride ? { ...baseArm, operationalStatus: statusOverride } : baseArm;
        return buildRow(arm, queue, printersById);
    }, [baseArm, queue, statusOverride, printersById]);

    const baseActivity = useMemo(
        () => buildActivityLog(queueForArm(armId), printersById),
        [armId, printersById],
    );

    const activity = useMemo(
        () => [
            ...localEvents.map((e) => ({ ...e, entry: toEntry(e.entry.item, printersById) })),
            ...baseActivity,
        ],
        [localEvents, baseActivity, printersById],
    );

    const backLink = (
        <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-sm text-slate-700 hover:text-slate-900 mb-6"
        >
            <ChevronLeft className="w-4 h-4" />
            Terug naar overzicht
        </button>
    );

    if (!row) {
        return (
            <div>
                {backLink}
                <p className="text-sm text-slate-500">Robotarm niet gevonden</p>
            </div>
        );
    }

    const { arm, currentTask, upcoming, history } = row;
    const queueRows = toQueueRows([...(currentTask ? [currentTask] : []), ...upcoming]);
    const historyRows = toQueueRows(history);
    const pausedMs = currentTask ? pausedMsByTask[currentTask.item.id] : undefined;

    const updateCurrentTask = (
        kind: ActivityEventKind,
        patch: (item: RobotArmQueueItem, now: string) => Partial<RobotArmQueueItem>,
        armStatus: RobotArmOperationalStatus,
    ) => {
        if (!currentTask) return;
        const now = new Date().toISOString();
        const updated = { ...currentTask.item, ...patch(currentTask.item, now), updatedAt: now };
        setQueue((items) => items.map((i) => (i.id === updated.id ? updated : i)));
        setLocalEvents((events) => [
            { id: `local-${updated.id}-${kind}-${now}`, kind, timestamp: now, entry: toEntry(updated, printersById) },
            ...events,
        ]);
        setStatusOverride(armStatus);
    };

    const handlePause = () => updateCurrentTask("paused", () => ({ status: "paused" }), "paused");

    const handleResume = () =>
        updateCurrentTask(
            "resumed",
            (item) => {
                const pausedFor = Math.max(0, Date.now() - Date.parse(item.updatedAt));
                setPausedMsByTask((m) => ({ ...m, [item.id]: (m[item.id] ?? 0) + pausedFor }));
                return { status: "active" };
            },
            "active",
        );

    const handleStop = () =>
        updateCurrentTask("cancelled", (_item, now) => ({ status: "cancelled", completedAt: now }), "idle");

    const warnings = [
        arm.operationalStatus === "error" && "De robotarm meldt een fout. Controleer de arm voordat je verdergaat.",
        arm.connectionStatus !== "connected" &&
        `Geen verbinding met de robotarm. Laatst gezien: ${formatDateTime(arm.lastSeenAt)}.`,
        printersError && `Printers konden niet worden geladen: ${printersError}`,
    ].filter((w): w is string => Boolean(w));

    return (
        <div>
            {backLink}

            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-[var(--brand-blue-light)] rounded-lg">
                        <Bot className="w-6 h-6 text-[var(--brand-blue)]" />
                    </div>
                    <div>
                        <h2 className="text-xl text-slate-900">{arm.name}</h2>
                        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
                            <span>{arm.serialNumber}</span>
                            <BadgeLabel badge={statusConfig[arm.operationalStatus]} />
                            <ConnectionLabel connection={arm.connectionStatus} />
                        </div>
                    </div>
                </div>

                <ArmControls task={currentTask} onPause={handlePause} onResume={handleResume} onStop={handleStop} />
            </div>

            {warnings.length > 0 && (
                <Alert variant="destructive" className="mb-6">
                    <AlertTriangle className="w-4 h-4" />
                    <AlertTitle>Aandacht vereist</AlertTitle>
                    <AlertDescription>
                        {warnings.map((w) => (
                            <p key={w}>{w}</p>
                        ))}
                    </AlertDescription>
                </Alert>
            )}

            <Tabs defaultValue="overview" className="gap-6">
                <TabsList>
                    <TabsTrigger value="overview" className={tabTriggerClass}>
                        Overzicht
                    </TabsTrigger>
                    <TabsTrigger value="queue" className={tabTriggerClass}>
                        Taakwachtrij ({queueRows.length})
                    </TabsTrigger>
                    <TabsTrigger value="history" className={tabTriggerClass}>
                        Taakgeschiedenis ({historyRows.length})
                    </TabsTrigger>
                    <TabsTrigger value="activity" className={tabTriggerClass}>
                        Activiteitenlog
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="overview">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <SectionCard
                            title="Robotarm informatie"
                            icon={<Cpu className="w-4 h-4 text-[var(--brand-blue)]" />}
                        >
                            <dl>
                                <InfoRow label="Naam">{arm.name}</InfoRow>
                                <InfoRow label="ID">{arm.id}</InfoRow>
                                <InfoRow label="Merk">{arm.brand}</InfoRow>
                                <InfoRow label="Model">{arm.model}</InfoRow>
                                <InfoRow label="Serienummer">{arm.serialNumber}</InfoRow>
                                <InfoRow label="Firmware">{arm.firmwareVersion}</InfoRow>
                                <InfoRow label="IP-adres">{arm.ipAddress}</InfoRow>
                                <InfoRow label="Locatie">{arm.location}</InfoRow>
                                <InfoRow label="Toegevoegd op">{formatDate(arm.createdAt)}</InfoRow>
                                <InfoRow label="Verbinding">
                                    <ConnectionLabel connection={arm.connectionStatus} />
                                </InfoRow>
                                <InfoRow label="Laatst gezien">{formatDateTime(arm.lastSeenAt)}</InfoRow>
                            </dl>
                        </SectionCard>
                        <CurrentTaskCard task={currentTask} pausedMs={pausedMs} />
                    </div>
                </TabsContent>

                <TabsContent value="queue">
                    <SectionCard
                        title="Taakwachtrij"
                        description="De volgorde wordt automatisch bepaald op basis van prioriteit."
                        action={<AddTaskDialog armName={arm.name} printers={printers} />}
                    >
                        <ArmQueueTable rows={queueRows} emptyText="Geen taken in de wachtrij" />
                    </SectionCard>
                </TabsContent>

                <TabsContent value="history">
                    <SectionCard title="Taakgeschiedenis" description="Afgeronde, mislukte en geannuleerde taken.">
                        <HistoryTable rows={historyRows} emptyText="Nog geen afgeronde taken" />
                    </SectionCard>
                </TabsContent>

                <TabsContent value="activity">
                    <SectionCard
                        title="Activiteitenlog"
                        description="Alle gebeurtenissen van deze robotarm, nieuwste eerst."
                    >
                        <ActivityLog events={activity} />
                    </SectionCard>
                </TabsContent>
            </Tabs>
        </div>
    );
};
