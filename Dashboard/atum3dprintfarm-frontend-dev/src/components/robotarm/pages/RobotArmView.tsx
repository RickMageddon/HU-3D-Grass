import type { ReactNode } from "react";
import { Activity, AlertTriangle, Bot, ChevronLeft, Cpu } from "lucide-react";
import { BadgeLabel, ConnectionLabel, TaskProgress } from "../components/RobotArmBadges";
import { AddTaskDialog } from "../components/AddTaskDialog";
import { ActivityLog } from "../components/ActivityLog";
import { ArmControls } from "../components/ArmControls";
import { ErrorState, LoadingState, SyncMessageBanner } from "../components/DataStatus";
import { ArmQueueTable, HistoryTable } from "../components/QueueTable";
import { SectionCard } from "../components/SectionCard";
import { Alert, AlertDescription, AlertTitle } from "../../ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/tabs";
import { useArmQueue } from "../hooks/useArmQueue";
import { useRobotArmData } from "../hooks/useRobotArmData";
import {
    buildRow,
    describeTask,
    formatDate,
    formatDateTime,
    formatDuration,
    queueForArm,
    queueStatusConfig,
    statusConfig,
    toQueueRows,
} from "../lib/robotArmData";
import type { PrintJob, PrinterSummary, QueueEntry, RobotArm, RobotArmQueueItem } from "../types/robotArm";
import "../styles/robotArm.css";

const tabTriggerClass =
    "cursor-pointer px-3 transition-colors text-slate-600 hover:bg-slate-100 hover:text-[var(--brand-blue)] " +
    "data-[state=active]:bg-[var(--brand-blue)] data-[state=active]:text-white data-[state=active]:shadow-sm " +
    "data-[state=active]:hover:bg-[var(--brand-blue-hover)]";

interface RobotArmViewProps {
    armId: number;
    onBack: () => void;
}

export const RobotArmView = ({ armId, onBack }: RobotArmViewProps) => {
    const { state, reload } = useRobotArmData();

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

    if (state.status === "loading") {
        return (
            <div>
                {backLink}
                <LoadingState />
            </div>
        );
    }

    if (state.status === "error") {
        return (
            <div>
                {backLink}
                <ErrorState message={state.message} onRetry={reload} />
            </div>
        );
    }

    const arm = state.data.robotArms.find((a) => a.id === armId);
    if (!arm) {
        return (
            <div>
                {backLink}
                <p className="text-sm text-slate-500">Robotarm niet gevonden</p>
            </div>
        );
    }

    return (
        <div>
            {backLink}
            <RobotArmDetail
                arm={arm}
                initialQueue={queueForArm(state.data.robotArmQueue, armId)}
                jobs={state.data.printJobs}
                printers={state.data.printers}
            />
        </div>
    );
};

interface RobotArmDetailProps {
    arm: RobotArm;
    initialQueue: RobotArmQueueItem[];
    jobs: PrintJob[];
    printers: PrinterSummary[];
}

function RobotArmDetail({ arm: loadedArm, initialQueue, jobs, printers }: RobotArmDetailProps) {
    const armQueue = useArmQueue({ initialQueue, jobs, printers });
    const { arm, currentTask, upcoming, history } = buildRow(loadedArm, armQueue.queue, armQueue.lookups);

    const queueRows = toQueueRows([...(currentTask ? [currentTask] : []), ...upcoming]);
    const historyRows = toQueueRows(history);
    const pausedMs = currentTask ? armQueue.pausedMsByTask[currentTask.item.id] : undefined;

    const warnings = [
        arm.operationalStatus === "error" && "De robotarm meldt een fout. Controleer de arm voordat je verdergaat.",
        arm.connectionStatus !== "connected" &&
        `Geen verbinding met de robotarm. Laatst gezien: ${formatDateTime(arm.lastSeenAt)}.`,
    ].filter((w): w is string => Boolean(w));

    return (
        <>
            <div className="flex ra-wrap items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-[var(--brand-blue-light)] rounded-lg">
                        <Bot className="w-6 h-6 text-[var(--brand-blue)]" />
                    </div>
                    <div>
                        <h2 className="text-xl text-slate-900">{arm.name}</h2>
                        <div className="flex ra-wrap items-center gap-3 text-sm text-slate-500">
                            <span>{arm.serialNumber}</span>
                            <BadgeLabel badge={statusConfig[arm.operationalStatus]} />
                            <ConnectionLabel connection={arm.connectionStatus} />
                        </div>
                    </div>
                </div>

                <ArmControls
                    task={currentTask}
                    busy={armQueue.pending}
                    onPause={armQueue.pause}
                    onResume={armQueue.resume}
                    onStop={armQueue.stop}
                />
            </div>

            {armQueue.message && (
                <SyncMessageBanner message={armQueue.message} onDismiss={armQueue.dismissMessage} />
            )}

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
                        action={
                            <AddTaskDialog
                                armId={arm.id}
                                armName={arm.name}
                                printers={printers}
                                onSubmit={armQueue.addTask}
                            />
                        }
                    >
                        <ArmQueueTable
                            rows={queueRows}
                            emptyText="Geen taken in de wachtrij"
                            onStart={armQueue.startTask}
                            onRemove={armQueue.removeTask}
                            busy={armQueue.pending}
                            armBusy={Boolean(currentTask)}
                        />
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
                        <ActivityLog events={armQueue.activity} />
                    </SectionCard>
                </TabsContent>
            </Tabs>
        </>
    );
}

interface InfoRowProps {
    label: string;
    children: ReactNode;
}

function InfoRow({ label, children }: InfoRowProps) {
    return (
        <div className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt className="text-slate-600">{label}</dt>
            <dd className="text-slate-900 text-right">{children}</dd>
        </div>
    );
}

interface InfoTileProps {
    label: string;
    value: string;
}

function InfoTile({ label, value }: InfoTileProps) {
    return (
        <div className="rounded-lg bg-slate-50 px-4 py-3">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="text-slate-900">{value}</div>
        </div>
    );
}

interface CurrentTaskCardProps {
    task: QueueEntry | undefined;
    pausedMs?: number;
}

function CurrentTaskCard({ task, pausedMs }: CurrentTaskCardProps) {
    return (
        <SectionCard title="Huidige taak" icon={<Activity className="w-4 h-4 text-[var(--brand-blue)]" />}>
            {task ? (
                <div className="flex flex-col gap-4">
                    <div>
                        <div className="text-slate-900">{describeTask(task)}</div>
                        <div className="text-xs text-slate-500">Printer: {task.printer?.name ?? "—"}</div>
                    </div>
                    <TaskProgress item={task.item} pausedMs={pausedMs} />
                    <div className="grid grid-cols-1 ra-tiles gap-3">
                        <InfoTile label="Gestart om" value={formatDateTime(task.item.startedAt)} />
                        <InfoTile label="Geschatte duur" value={formatDuration(task.item.estimatedDuration)} />
                    </div>
                    <div>
                        <BadgeLabel badge={queueStatusConfig[task.item.status]} withDot={false} />
                    </div>
                </div>
            ) : (
                <p className="text-sm text-slate-500">Geen actieve taak</p>
            )}
        </SectionCard>
    );
}
