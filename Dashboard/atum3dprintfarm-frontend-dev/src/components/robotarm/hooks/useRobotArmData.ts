import { useCallback, useEffect, useState } from "react";
import { loadRobotArmData } from "../lib/robotArmApi";
import type { RobotArmData } from "../types/robotArm";

export type RobotArmDataState =
    | { status: "loading" }
    | { status: "ready"; data: RobotArmData }
    | { status: "error"; message: string };

export function useRobotArmData() {
    const [state, setState] = useState<RobotArmDataState>({ status: "loading" });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        setState({ status: "loading" });
        loadRobotArmData(controller.signal)
            .then((data) => setState({ status: "ready", data }))
            .catch((err: unknown) => {
                if (err instanceof DOMException && err.name === "AbortError") return;
                setState({ status: "error", message: err instanceof Error ? err.message : "Laden mislukt" });
            });
        return () => controller.abort();
    }, [attempt]);

    const reload = useCallback(() => setAttempt((n) => n + 1), []);

    return { state, reload };
}
