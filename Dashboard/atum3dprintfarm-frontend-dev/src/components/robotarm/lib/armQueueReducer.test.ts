import { describe, expect, it } from "vitest";
import { armQueueReducer, controlTransitions, initArmQueueState } from "./armQueueReducer";
import { job, makeItem } from "../test/fixtures";

const T0 = "2026-11-18T10:00:00.000Z";
const T1 = "2026-11-18T10:02:00.000Z";

describe("controlTransitions", () => {
    it("maps each button to the status the backend should set", () => {
        expect(controlTransitions.pause).toEqual({ status: "paused", kind: "paused" });
        expect(controlTransitions.resume).toEqual({ status: "active", kind: "resumed" });
        expect(controlTransitions.stop).toEqual({ status: "cancelled", kind: "cancelled" });
    });
});

describe("armQueueReducer", () => {
    it("pausing and resuming records the paused time", () => {
        let state = initArmQueueState([makeItem({ id: 1, status: "active" })], []);
        const paused = makeItem({ id: 1, status: "paused", updatedAt: T0 });
        state = armQueueReducer(state, { type: "taskUpdated", item: paused, kind: "paused", now: T0 });
        const resumed = makeItem({ id: 1, status: "active", updatedAt: T1 });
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
            item: makeItem({ id: 1, status: "active", updatedAt: T1 }),
            kind: "resumed",
            now: T1,
        });
        expect(state.pausedMsByTask[1]).toBe(1000 + 2 * 60 * 1000);
    });

    it("starting a waiting task makes it the current task and logs it", () => {
        let state = initArmQueueState([makeItem({ id: 1, status: "queued" })], []);
        const started = makeItem({ id: 1, status: "active", startedAt: T0, updatedAt: T0 });
        state = armQueueReducer(state, { type: "taskUpdated", item: started, kind: "started", now: T0 });

        expect(state.queue[0]).toMatchObject({ status: "active", startedAt: T0 });
        expect(state.pausedMsByTask[1]).toBeUndefined();
        expect(state.localEvents[0]).toMatchObject({ kind: "started", item: { id: 1 } });
    });

    it("ignores an update for an unknown task", () => {
        const state = initArmQueueState([], []);
        expect(armQueueReducer(state, { type: "taskUpdated", item: makeItem({ id: 9 }), kind: "paused", now: T0 })).toBe(state);
    });

    it("adds a task with its print job and logs it", () => {
        const item = makeItem({ id: 5, printJobId: job.id, status: "queued", quantity: 2, priority: "high" });
        const state = armQueueReducer(initArmQueueState([], []), { type: "taskAdded", item, job, now: T0 });

        expect(state.queue).toEqual([item]);
        expect(state.jobs).toEqual([job]);
        expect(state.localEvents[0]).toMatchObject({ kind: "created", item: { id: 5 } });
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
