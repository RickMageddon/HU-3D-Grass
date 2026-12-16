import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, createQueueItem, deleteQueueItem, loadRobotArmData, updateQueueItemStatus } from "./robotArmApi";

function respondWith(handler: (url: string) => Response) {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => handler(url)));
}

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("loadRobotArmData", () => {
    it("loads robot arms, tasks, print jobs and printers from the API", async () => {
        respondWith((url) => {
            if (url.endsWith("/robot-arms")) return json([{ id: 1 }]);
            if (url.endsWith("/robot-arm-queue")) return json([{ id: 2 }]);
            if (url.endsWith("/print-jobs")) return json([{ id: 3 }]);
            return json([{ id: 4 }]);
        });
        expect(await loadRobotArmData()).toEqual({
            robotArms: [{ id: 1 }],
            robotArmQueue: [{ id: 2 }],
            printJobs: [{ id: 3 }],
            printers: [{ id: 4 }],
        });
    });

    it("throws an ApiError when an endpoint fails", async () => {
        respondWith((url) => (url.endsWith("/printers") ? json([]) : json({ detail: "Not Found" }, 404)));
        await expect(loadRobotArmData()).rejects.toMatchObject({ name: "ApiError", status: 404 });
    });

    it("throws a clear error when the server is down", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
        await expect(loadRobotArmData()).rejects.toThrow("Server niet bereikbaar");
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
        respondWith(() => json({}, 409));
        await expect(updateQueueItemStatus(5, "paused")).rejects.toMatchObject({
            name: "ApiError",
            status: 409,
        } satisfies Partial<ApiError>);
    });
});

describe("createQueueItem", () => {
    it("uploads the file with the form fields as multipart", async () => {
        const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json({ item: { id: 1 }, job: { id: 2 } }, 201));
        vi.stubGlobal("fetch", fetchMock);
        const file = new File(["solid"], "kubus.stl");
        await createQueueItem({ robotArmId: 1, file, printerId: 7, quantity: 2, priority: "high" });

        const [url, init] = fetchMock.mock.calls[0];
        const body = init?.body as FormData;
        expect(url).toBe("/api/robot-arm-queue");
        expect(init?.method).toBe("POST");
        expect(body.get("robotArmId")).toBe("1");
        expect(body.get("printerId")).toBe("7");
        expect(body.get("quantity")).toBe("2");
        expect(body.get("priority")).toBe("high");
        expect((body.get("file") as File).name).toBe("kubus.stl");
    });
});

describe("deleteQueueItem", () => {
    it("sends a DELETE and accepts an empty 204 response", async () => {
        const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
        vi.stubGlobal("fetch", fetchMock);
        await expect(deleteQueueItem(3)).resolves.toBeUndefined();
        expect(fetchMock).toHaveBeenCalledWith("/api/robot-arm-queue/3", { method: "DELETE" });
    });
});
