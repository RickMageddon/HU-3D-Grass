import type { ReactNode } from "react";
import type {
    ActivityEvent,
    Badge,
    PrinterSummary,
    QueueEntry,
    QueueRow,
    RobotArmConnectionStatus,
    RobotArmQueueItem,
} from "./robotArm";

export interface StatCardProps {
    icon: ReactNode;
    color: string;
    title: string;
    value: string;
}

export interface TaskProgressProps {
    item: RobotArmQueueItem;
    pausedMs?: number;
}

export interface SectionCardProps {
    title: string;
    description?: string;
    icon?: ReactNode;
    action?: ReactNode;
    children: ReactNode;
}

export interface ArmControlsProps {
    task: QueueEntry | undefined;
    onPause: () => void;
    onResume: () => void;
    onStop: () => void;
}

export interface BadgeLabelProps {
    badge: Badge;
    withDot?: boolean;
}

export interface ConnectionLabelProps {
    connection: RobotArmConnectionStatus;
}

export interface QueueTableProps {
    rows: QueueRow[];
    emptyText: string;
}

export interface InfoRowProps {
    label: string;
    children: ReactNode;
}

export interface InfoTileProps {
    label: string;
    value: string;
}

export interface CurrentTaskCardProps {
    task: QueueEntry | undefined;
    pausedMs?: number;
}

export interface CurrentTaskDetailsProps {
    task: QueueEntry;
    pausedMs?: number;
}

export interface RobotArmViewProps {
    armId: number;
    onBack: () => void;
}

export interface ActivityLogProps {
    events: ActivityEvent[];
}

export interface AddTaskDialogProps {
    armName: string;
    printers: PrinterSummary[];
}

export interface RobotArmHomepageProps {
    onSelectArm: (armId: number) => void;
}
