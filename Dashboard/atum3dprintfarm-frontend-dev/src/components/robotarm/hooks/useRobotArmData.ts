import { useEffect, useState } from "react";
import { loadRobotArmData, type LoadResult } from "../lib/robotArmApi";

export type RobotArmDataState = { status: "loading" } | ({ status: "ready" } & LoadResult);

export function useRobotArmData(): RobotArmDataState {
    const [state, setState] = useState<RobotArmDataState>({ status: "loading" });

    useEffect(() => {
        const controller = new AbortController();
        loadRobotArmData(controller.signal)
            .then((result) => setState({ status: "ready", ...result }))
            .catch(() => {});
        return () => controller.abort();
    }, []);

    return state;
}
