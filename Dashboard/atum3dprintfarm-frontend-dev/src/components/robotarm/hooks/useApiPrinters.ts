import { useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "../../../lib/api";
import type { PrinterSummary } from "../types/robotArm";

export function useApiPrinters() {
    const [printers, setPrinters] = useState<PrinterSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();

        fetch(`${API_BASE_URL}/printers`, { signal: controller.signal })
            .then((res) => {
                if (!res.ok) throw new Error(`Printers laden mislukt (HTTP ${res.status})`);
                return res.json();
            })
            .then((data: PrinterSummary[]) => {
                setPrinters(Array.isArray(data) ? data : []);
                setError(null);
            })
            .catch((err: unknown) => {
                if (err instanceof DOMException && err.name === "AbortError") return;
                setError(err instanceof Error ? err.message : "Printers laden mislukt");
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
    }, []);

    const printersById = useMemo(() => new Map(printers.map((p) => [p.id, p])), [printers]);

    return { printers, printersById, loading, error };
}
