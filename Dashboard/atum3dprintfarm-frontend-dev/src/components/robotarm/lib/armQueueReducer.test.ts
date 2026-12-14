import { describe, expect, it } from "vitest";
import { applyControlAction, armQueueReducer, createLocalTask, initArmQueueState } from "./armQueueReducer";
import { makeItem } from "../test/fixtures";

const T0 = "2026-11-18T10:00:00.000Z";
const T1 = "2026-11-18T10:02:00.000Z";

describe("applyControlAction", () => {
    const active = makeItem({ id: 1, status: "active", startedAt: "2026-11-18T09:00:00Z" });

    it("pause -> paused", () => {
        expect(applyControlAction(active, "pause", T0)).toMatchObject({ status: "paused", updatedAt: T0 });
    });

    it("resume -> active", () => {
        expect(applyControlAction({ ...active, status: "paused" }, "resume", T0).status).toBe("active");
    });

    it("stop -> cancelled with an end time", () => {
        expect(applyControlAction(active, "stop", T0)).toMatchObject({ status: "cancelled", completedAt: T0 });
    });
});

describe("armQueueReducer", () => {
    it("pausing and resuming records the paused time", () => {
        let state = initArmQueueState([makeItem({ id: 1, status: "active" })], []);
        const paused = applyControlAction(state.queue[0], "pause", T0);
        state = armQueueReducer(state, { type: "taskUpdated", item: paused, kind: "paused", now: T0 });
        const resumed = applyControlAction(state.queue[0], "resume", T1);
        state = armQueueReducer(state, { type: "taskUpdated", item: resumed, kind: "resumed", now: T1 });

        expect(state.queue[0].status).toBe("active");
        expect(state.pausedMsByTask[1]).toBe(2 * 60 * 1000);
        expect(state.localEvents.map((e) => e.kind)).toEqual(["resumed", "paused"]);
    });

    it("adds pause time up over several pauses", () => {
        let state = initArmQueueState([makeItem({ id: 1, status: "paused", updatedAt: T0 })], []);
        state = { ...state, pausedMsByTask: { 1: 1000 } };
        state = armQueueReducer(state, {
            type: "taskUpdated",
            item: applyControlAction(state.queue[0], "resume", T1),
            kind: "resumed",
            now: T1,
        });
        expect(state.pausedMsByTask[1]).toBe(1000 + 2 * 60 * 1000);
    });

    it("ignores an update for an unknown task", () => {
        const state = initArmQueueState([], []);
        expect(armQueueReducer(state, { type: "taskUpdated", item: makeItem({ id: 9 }), kind: "paused", now: T0 })).toBe(state);
    });

    it("adds a task with its print job and logs it", () => {
        const file = new File(["x"], "kubus.stl");
        const { item, job } = createLocalTask(
            { robotArmId: 1, file, printerId: 7, quantity: 2, priority: "high" },
            -1,
            T0,
        );
        const state = armQueueReducer(initArmQueueState([], []), { type: "taskAdded", item, job, now: T0 });

        expect(state.queue).toEqual([item]);
        expect(state.jobs[0].fileName).toBe("kubus.stl");
        expect(item).toMatchObject({ id: -1, printJobId: -1, status: "queued", quantity: 2, priority: "high" });
        expect(state.localEvents[0].kind).toBe("created");
    });

    it("removes a task and logs it", () => {
        const state = armQueueReducer(initArmQueueState([makeItem({ id: 1 }), makeItem({ id: 2 })], []), {
            type: "taskRemoved",
            id: 1,
            now: T0,
        });
        expect(state.queue.map((i) => i.id)).toEqual([2]);
        expect(state.localEvents[0]).toMatchObject({ kind: "removed", item: { id: 1 } });
    });

    it("does not change the original state (immutability)", () => {
        const original = initArmQueueState([makeItem({ id: 1 })], []);
        armQueueReducer(original, { type: "taskRemoved", id: 1, now: T0 });
        expect(original.queue).toHaveLength(1);
    });
});
