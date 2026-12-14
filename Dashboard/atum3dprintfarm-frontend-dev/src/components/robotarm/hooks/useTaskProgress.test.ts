import { describe, expect, it } from "vitest";
import { calculateTaskProgress } from "./useTaskProgress";
import { makeItem } from "../test/fixtures";

const start = "2026-11-18T10:00:00Z";
const at = (iso: string) => Date.parse(iso);

describe("calculateTaskProgress", () => {
    it("is null for a task that has not started", () => {
        expect(calculateTaskProgress(makeItem(), at(start))).toBeNull();
    });

    it("computes percentage and time left", () => {
        const item = makeItem({ status: "active", startedAt: start, estimatedDuration: 600 });
        expect(calculateTaskProgress(item, at("2026-11-18T10:05:00Z"))).toEqual({ percent: 50, remaining: 300 });
    });

    it("does not count paused time", () => {
        const item = makeItem({ status: "active", startedAt: start, estimatedDuration: 600 });
        const twoMinutes = 2 * 60 * 1000;
        expect(calculateTaskProgress(item, at("2026-11-18T10:05:00Z"), twoMinutes)?.remaining).toBe(420);
    });

    it("stands still while paused", () => {
        const item = makeItem({ status: "paused", startedAt: start, updatedAt: "2026-11-18T10:01:00Z", estimatedDuration: 600 });
        expect(calculateTaskProgress(item, at("2026-11-18T11:00:00Z"))?.percent).toBe(10);
    });

    it("caps at 100% and reports overtime as negative", () => {
        const item = makeItem({ status: "active", startedAt: start, estimatedDuration: 60 });
        expect(calculateTaskProgress(item, at("2026-11-18T10:02:00Z"))).toEqual({ percent: 100, remaining: -60 });
    });
});
