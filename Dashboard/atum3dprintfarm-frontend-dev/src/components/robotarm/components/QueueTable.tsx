import { useMemo } from "react";
import DataTable, { type TableColumn, type TableStyles } from "react-data-table-component";
import { Play, Trash2 } from "lucide-react";
import { Card } from "../../ui/card";
import { BadgeLabel } from "./RobotArmBadges";
import { ConfirmDialog } from "./ConfirmDialog";
import {
    actualDuration,
    describeTask,
    formatDateTime,
    formatDuration,
    priorityConfig,
    priorityRank,
    queueStatusConfig,
    taskTypeLabels,
} from "../lib/robotArmData";
import type { QueueRow } from "../types/robotArm";

export const tableStyles: TableStyles = {
    table: { style: { backgroundColor: "var(--ra-surface)" } },
    headRow: {
        style: { minHeight: "48px", borderBottom: "1px solid var(--ra-border)" },
    },
    headCells: {
        style: { fontSize: "14px", fontWeight: 500, color: "var(--ra-text)" },
    },
    rows: {
        style: {
            minHeight: "60px",
            fontSize: "14px",
            "&:not(:last-of-type)": { borderBottom: "1px solid var(--ra-border)" },
        },
        highlightOnHoverStyle: { backgroundColor: "var(--ra-surface-muted)", outline: "none" },
    },
    pagination: { style: { borderTop: "1px solid var(--ra-border)", color: "var(--ra-text-muted)" } },
};

interface QueueTableProps {
    rows: QueueRow[];
    emptyText: string;
}

const queueColumns: TableColumn<QueueRow>[] = [
    { name: "#", selector: (row) => row.item.id, width: "64px" },
    {
        name: "Taak",
        selector: (row) => taskTypeLabels[row.item.taskType],
        cell: (row) => (
            <div>
                <div className="text-slate-900">{taskTypeLabels[row.item.taskType]}</div>
                {row.armName && <div className="text-xs text-slate-500">{row.armName}</div>}
            </div>
        ),
        grow: 2,
    },
    {
        name: "Printjob",
        selector: (row) => row.job?.fileName ?? "",
        cell: (row) => <span className="text-slate-900">{row.job?.fileName ?? "—"}</span>,
        grow: 2,
    },
    {
        name: "Printer",
        selector: (row) => row.printer?.name ?? "",
        cell: (row) => <span className="text-slate-900">{row.printer?.name ?? "—"}</span>,
    },
    {
        name: "Prioriteit",
        selector: (row) => priorityRank[row.item.priority],
        cell: (row) => <BadgeLabel badge={priorityConfig[row.item.priority]} withDot={false} />,
    },
    {
        name: "Status",
        selector: (row) => row.item.status,
        cell: (row) => <BadgeLabel badge={queueStatusConfig[row.item.status]} />,
    },
    {
        name: "Geschatte duur",
        selector: (row) => row.item.estimatedDuration,
        cell: (row) => <span className="text-slate-900">{formatDuration(row.item.estimatedDuration)}</span>,
    },
];

export function QueueTable({ rows, emptyText }: QueueTableProps) {
    return (
        <Card className="overflow-hidden">
            <DataTable
                columns={queueColumns}
                data={rows}
                keyField="id"
                customStyles={tableStyles}
                highlightOnHover
                noDataComponent={<div className="p-6 text-slate-500">{emptyText}</div>}
            />
        </Card>
    );
}

const armQueueStyles: TableStyles = {
    table: { style: { backgroundColor: "transparent" } },
    rows: {
        style: {
            minHeight: "64px",
            fontSize: "14px",
            backgroundColor: "var(--ra-surface-muted)",
            border: "1px solid var(--ra-surface-subtle)",
            borderRadius: "12px",
            marginBottom: "8px",
        },
    },
};

function describeQueueDetails(row: QueueRow): string {
    return [
        row.printer?.name ?? "Geen printer",
        `${row.item.quantity}×`,
        formatDuration(row.item.estimatedDuration),
        `Prioriteit: ${priorityConfig[row.item.priority].label}`,
    ].join(" · ");
}

interface RemoveTaskButtonProps {
    row: QueueRow;
    disabled: boolean;
    onRemove: (id: number) => void;
}

function RemoveTaskButton({ row, disabled, onRemove }: RemoveTaskButtonProps) {
    if (row.item.status !== "queued") return null;
    return (
        <ConfirmDialog
            trigger={
                <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Verwijder taak ${describeTask(row)}`}
                    className="cursor-pointer rounded-md p-2 text-red-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <Trash2 className="w-4 h-4" />
                </button>
            }
            title="Taak verwijderen?"
            description={<>“{describeTask(row)}” wordt uit de wachtrij verwijderd.</>}
            confirmLabel="Verwijderen"
            onConfirm={() => onRemove(row.item.id)}
        />
    );
}

interface StartTaskButtonProps {
    row: QueueRow;
    disabled: boolean;
    armBusy: boolean;
    onStart: (id: number) => void;
}

function StartTaskButton({ row, disabled, armBusy, onStart }: StartTaskButtonProps) {
    if (row.item.status !== "queued") return null;
    const label = armBusy ? "De robotarm is al bezig met een taak" : `Start taak ${describeTask(row)}`;
    return (
        <button
            type="button"
            disabled={disabled || armBusy}
            onClick={() => onStart(row.item.id)}
            aria-label={label}
            title={label}
            className="cursor-pointer rounded-md p-2 text-green-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
            <Play className="w-4 h-4" />
        </button>
    );
}

interface ArmQueueTableProps extends QueueTableProps {
    onStart: (id: number) => void;
    onRemove: (id: number) => void;
    busy: boolean;
    armBusy: boolean;
}

export function ArmQueueTable({ rows, emptyText, onStart, onRemove, busy, armBusy }: ArmQueueTableProps) {
    const columns = useMemo<TableColumn<QueueRow>[]>(
        () => [
            {
                name: "#",
                cell: (_row, index) => <span className="text-slate-400">{index + 1}</span>,
                width: "56px",
                center: true,
            },
            {
                name: "Taak",
                cell: (row) => (
                    <div className="min-w-0 py-2">
                        <div className="text-base text-slate-900">{describeTask(row)}</div>
                        <div className="text-sm text-slate-500">{describeQueueDetails(row)}</div>
                    </div>
                ),
                grow: 1,
            },
            {
                name: "Status",
                cell: (row) => <BadgeLabel badge={queueStatusConfig[row.item.status]} withDot={false} />,
                width: "140px",
                right: true,
            },
            {
                name: "Acties",
                cell: (row) => (
                    <div className="flex items-center gap-1">
                        <StartTaskButton row={row} disabled={busy} armBusy={armBusy} onStart={onStart} />
                        <RemoveTaskButton row={row} disabled={busy} onRemove={onRemove} />
                    </div>
                ),
                width: "104px",
                center: true,
            },
        ],
        [busy, armBusy, onStart, onRemove],
    );

    return (
        <DataTable
            columns={columns}
            data={rows}
            keyField="id"
            customStyles={armQueueStyles}
            noTableHead
            noDataComponent={<div className="p-6 text-slate-500">{emptyText}</div>}
        />
    );
}

const historyColumns: TableColumn<QueueRow>[] = [
    {
        name: "Taak",
        selector: (row) => describeTask(row),
        cell: (row) => (
            <div className="min-w-0 py-2">
                <div className="text-slate-900">{describeTask(row)}</div>
                <div className="text-xs text-slate-500">{row.printer?.name ?? "Geen printer"}</div>
            </div>
        ),
        sortable: true,
        grow: 2,
    },
    {
        name: "Gestart",
        selector: (row) => row.item.startedAt ?? "",
        cell: (row) => <span className="text-slate-900">{formatDateTime(row.item.startedAt)}</span>,
        sortable: true,
    },
    {
        name: "Afgerond",
        selector: (row) => row.item.completedAt ?? row.item.updatedAt,
        cell: (row) => <span className="text-slate-900">{formatDateTime(row.item.completedAt)}</span>,
        sortable: true,
    },
    {
        name: "Duur",
        selector: (row) => actualDuration(row.item) ?? -1,
        cell: (row) => {
            const duration = actualDuration(row.item);
            return (
                <span className="text-slate-900">
                    {duration != null ? formatDuration(duration) : "—"}
                    <span className="text-xs text-slate-500"> / {formatDuration(row.item.estimatedDuration)}</span>
                </span>
            );
        },
        sortable: true,
    },
    {
        name: "Status",
        selector: (row) => row.item.status,
        cell: (row) => <BadgeLabel badge={queueStatusConfig[row.item.status]} withDot={false} />,
        sortable: true,
    },
];

export function HistoryTable({ rows, emptyText }: QueueTableProps) {
    return (
        <DataTable
            columns={historyColumns}
            data={rows}
            keyField="id"
            customStyles={tableStyles}
            highlightOnHover
            pagination
            paginationPerPage={10}
            noDataComponent={<div className="p-6 text-slate-500">{emptyText}</div>}
        />
    );
}
