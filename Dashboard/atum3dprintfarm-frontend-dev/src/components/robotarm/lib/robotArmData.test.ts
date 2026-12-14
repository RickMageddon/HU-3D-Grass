import { describe, expect, it } from "vitest";
import {
    actualDuration,
    buildActivityLog,
    buildRow,
    createLookups,
    deriveOperationalStatus,
    describeTask,
    findCurrentTask,
    formatDuration,
    toEntry,
} from "./robotArmData";
import { job, makeArm, makeItem, printer } from "../test/fixtures";

const lookups = createLookups([job], [printer]);
const ids = (entries: { item: { id: number } }[]) => entries.map((e) => e.item.id);

describe("buildRow", () => {
    it("sorts waiting tasks by priority, then by age", () => {
        const queue = [
            makeItem({ id: 1, priority: "low", createdAt: "2026-11-18T08:00:00Z" }),
            makeItem({ id: 2, priority: "normal", createdAt: "2026-11-18T09:00:00Z" }),
            makeItem({ id: 3, priority: "high", createdAt: "2026-11-18T10:00:00Z" }),
            makeItem({ id: 4, priority: "normal", createdAt: "2026-11-18T08:30:00Z" }),
        ];
        expect(ids(buildRow(makeArm(), queue, lookups).upcoming)).toEqual([3, 4, 2, 1]);
    });

    it("puts finished tasks in the history, most recent first", () => {
        const queue = [
            makeItem({ id: 1, status: "completed", completedAt: "2026-11-18T08:00:00Z" }),
            makeItem({ id: 2, status: "failed", completedAt: "2026-11-18T09:00:00Z" }),
            makeItem({ id: 3, status: "cancelled", completedAt: null, updatedAt: "2026-11-18T10:00:00Z" }),
            makeItem({ id: 4, status: "queued" }),
        ];
        expect(ids(buildRow(makeArm(), queue, lookups).history)).toEqual([3, 2, 1]);
    });

    it("does not count cancelled tasks in the progress", () => {
        const queue = [
            makeItem({ id: 1, status: "completed" }),
            makeItem({ id: 2, status: "cancelled" }),
            makeItem({ id: 3, status: "queued" }),
        ];
        const row = buildRow(makeArm(), queue, lookups);
        expect(row.doneCount).toBe(1);
        expect(row.totalCount).toBe(2);
    });

    it("derives the arm status from the current task", () => {
        const queue = [makeItem({ id: 1, status: "paused" })];
        expect(buildRow(makeArm({ operationalStatus: "active" }), queue, lookups).arm.operationalStatus).toBe("paused");
    });
});

describe("findCurrentTask", () => {
    it("prefers an active task over a paused one", () => {
        const queue = [makeItem({ id: 1, status: "paused" }), makeItem({ id: 2, status: "active" })];
        expect(findCurrentTask(queue)?.id).toBe(2);
    });

    it("falls back to a paused task", () => {
        const queue = [makeItem({ id: 1, status: "queued" }), makeItem({ id: 2, status: "paused" })];
        expect(findCurrentTask(queue)?.id).toBe(2);
    });

    it("returns undefined when nothing is running", () => {
        expect(findCurrentTask([makeItem({ status: "queued" })])).toBeUndefined();
    });
});

describe("deriveOperationalStatus", () => {
    it("keeps an error, whatever the task", () => {
        expect(deriveOperationalStatus("error", makeItem({ status: "active" }))).toBe("error");
    });

    it("is idle without a current task", () => {
        expect(deriveOperationalStatus("active", undefined)).toBe("idle");
    });

    it("follows the task status", () => {
        expect(deriveOperationalStatus("idle", makeItem({ status: "active" }))).toBe("active");
        expect(deriveOperationalStatus("idle", makeItem({ status: "paused" }))).toBe("paused");
    });
});

describe("toEntry / describeTask", () => {
    it("resolves the print job and printer", () => {
        const entry = toEntry(makeItem({ printJobId: 3, printerId: 7 }), lookups);
        expect(entry.job?.fileName).toBe("kubus.stl");
        expect(entry.printer?.name).toBe("Printer 7");
        expect(describeTask(entry)).toBe("Pick & Place — kubus.stl");
    });

    it("leaves unknown ids empty instead of crashing", () => {
        const entry = toEntry(makeItem({ printJobId: 99, printerId: 99 }), lookups);
        expect(entry.job).toBeUndefined();
        expect(entry.printer).toBeUndefined();
        expect(describeTask(entry)).toBe("Pick & Place");
    });
});

describe("buildActivityLog", () => {
    it("creates an event per timestamp, newest first", () => {
        const queue = [
            makeItem({
                id: 1,
                status: "completed",
                createdAt: "2026-11-18T08:00:00Z",
                startedAt: "2026-11-18T09:00:00Z",
                completedAt: "2026-11-18T10:00:00Z",
            }),
        ];
        expect(buildActivityLog(queue, lookups).map((e) => e.kind)).toEqual(["completed", "started", "created"]);
    });

    it("adds a paused event for a paused task", () => {
        const queue = [makeItem({ status: "paused", startedAt: "2026-11-18T09:00:00Z", updatedAt: "2026-11-18T09:30:00Z" })];
        expect(buildActivityLog(queue, lookups)[0].kind).toBe("paused");
    });
});

describe("actualDuration", () => {
    it("is the time between start and end in seconds", () => {
        expect(actualDuration(makeItem({ startedAt: "2026-11-18T07:00:00Z", completedAt: "2026-11-18T07:04:10Z" }))).toBe(250);
    });

    it("is null for a task that has not finished", () => {
        expect(actualDuration(makeItem({ startedAt: "2026-11-18T07:00:00Z" }))).toBeNull();
    });
});

describe("formatDuration", () => {
    it.each([
        [300, "5m"],
        [250, "4m 10s"],
        [3900, "1u 5m"],
        [0, "onbekend"],
    ])("%i seconds -> %s", (seconds, expected) => {
        expect(formatDuration(seconds)).toBe(expected);
    });
});
