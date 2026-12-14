import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, loadRobotArmData, updateQueueItemStatus } from "./robotArmApi";
import { mockData } from "../data/mockData";

function respondWith(handler: (url: string) => Response) {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => handler(url)));
}

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("loadRobotArmData", () => {
    it("uses the API when every endpoint answers", async () => {
        respondWith((url) => json(url.endsWith("/robot-arms") ? [{ id: 42 }] : []));
        const result = await loadRobotArmData();
        expect(result.source).toBe("api");
        expect(result.data.robotArms).toEqual([{ id: 42 }]);
    });

    it("falls back to test data entirely when one endpoint is missing", async () => {
        respondWith((url) => (url.endsWith("/printers") ? json([{ id: 1 }]) : json({ detail: "Not Found" }, 404)));
        const result = await loadRobotArmData();
        expect(result.source).toBe("mock");
        expect(result.data).toBe(mockData);
        expect(result.reason).toContain("HTTP 404");
    });

    it("falls back to test data when the server is down", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
        const result = await loadRobotArmData();
        expect(result.source).toBe("mock");
        expect(result.reason).toBe("Server niet bereikbaar");
    });
});

describe("updateQueueItemStatus", () => {
    it("sends a PATCH with the new status", async () => {
        const fetchMock = vi.fn(async () => json({ id: 5, status: "paused" }));
        vi.stubGlobal("fetch", fetchMock);
        await updateQueueItemStatus(5, "paused");
        expect(fetchMock).toHaveBeenCalledWith(
            "/api/robot-arm-queue/5",
            expect.objectContaining({ method: "PATCH", body: JSON.stringify({ status: "paused" }) }),
        );
    });

    it("throws an ApiError with the HTTP status on failure", async () => {
        respondWith(() => json({}, 500));
        await expect(updateQueueItemStatus(5, "paused")).rejects.toMatchObject({
            name: "ApiError",
            status: 500,
        } satisfies Partial<ApiError>);
    });
});
