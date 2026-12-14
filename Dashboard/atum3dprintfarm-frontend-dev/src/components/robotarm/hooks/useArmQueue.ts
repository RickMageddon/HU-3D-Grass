import { useMemo, useReducer, useState } from "react";
import {
    armQueueReducer,
    controlTransitions,
    initArmQueueState,
    type ArmQueueAction,
    type ControlAction,
} from "../lib/armQueueReducer";
import { createQueueItem, deleteQueueItem, updateQueueItemStatus } from "../lib/robotArmApi";
import { buildActivityLog, createLookups, findCurrentTask, sortNewestFirst, toEntry } from "../lib/robotArmData";
import type { NewTaskInput, PrintJob, PrinterSummary, RobotArmQueueItem } from "../types/robotArm";

interface UseArmQueueOptions {
    initialQueue: RobotArmQueueItem[];
    jobs: PrintJob[];
    printers: PrinterSummary[];
}

export function useArmQueue({ initialQueue, jobs, printers }: UseArmQueueOptions) {
    const [state, dispatch] = useReducer(armQueueReducer, undefined, () => initArmQueueState(initialQueue, jobs));
    const [loadedQueue] = useState(initialQueue);
    const [pending, setPending] = useState(false);
    const [message, setMessage] = useState<string | null>(null);

    const lookups = useMemo(() => createLookups(state.jobs, printers), [state.jobs, printers]);

    const activity = useMemo(() => {
        const local = state.localEvents.map(({ id, kind, timestamp, item }) => ({
            id,
            kind,
            timestamp,
            entry: toEntry(item, lookups),
        }));
        return sortNewestFirst([...local, ...buildActivityLog(loadedQueue, lookups)]);
    }, [state.localEvents, loadedQueue, lookups]);

    async function sync<T>(request: () => Promise<T>, onSuccess: (result: T) => ArmQueueAction): Promise<boolean> {
        setPending(true);
        setMessage(null);
        try {
            dispatch(onSuccess(await request()));
            return true;
        } catch (err) {
            setMessage(err instanceof Error ? err.message : "Actie mislukt");
            return false;
        } finally {
            setPending(false);
        }
    }

    function control(action: ControlAction) {
        const current = findCurrentTask(state.queue);
        if (!current) return;
        const now = new Date().toISOString();
        const { status, kind } = controlTransitions[action];
        void sync(
            () => updateQueueItemStatus(current.id, status),
            (item) => ({ type: "taskUpdated", item, kind, now }),
        );
    }

    function startTask(id: number) {
        if (findCurrentTask(state.queue)) return;
        const now = new Date().toISOString();
        void sync(
            () => updateQueueItemStatus(id, "active"),
            (item) => ({ type: "taskUpdated", item, kind: "started", now }),
        );
    }

    function addTask(input: NewTaskInput): Promise<boolean> {
        const now = new Date().toISOString();
        return sync(
            () => createQueueItem(input),
            ({ item, job }) => ({ type: "taskAdded", item, job, now }),
        );
    }

    function removeTask(id: number) {
        const now = new Date().toISOString();
        void sync(
            () => deleteQueueItem(id),
            () => ({ type: "taskRemoved", id, now }),
        );
    }

    return {
        queue: state.queue,
        lookups,
        pausedMsByTask: state.pausedMsByTask,
        activity,
        pending,
        message,
        dismissMessage: () => setMessage(null),
        pause: () => control("pause"),
        resume: () => control("resume"),
        stop: () => control("stop"),
        startTask,
        addTask,
        removeTask,
    };
}
