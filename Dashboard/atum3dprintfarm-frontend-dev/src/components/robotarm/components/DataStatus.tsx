import { Info, Loader2, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "../../ui/alert";
import { Card } from "../../ui/card";
import type { SyncMessage } from "../hooks/useArmQueue";

export function LoadingState() {
    return (
        <Card className="p-6">
            <p className="inline-flex items-center gap-2 text-sm text-slate-500" role="status">
                <Loader2 className="w-4 h-4" />
                Robotarmgegevens laden…
            </p>
        </Card>
    );
}

interface MockDataNoticeProps {
    reason?: string;
}

export function MockDataNotice({ reason }: MockDataNoticeProps) {
    return (
        <Alert className="mb-6">
            <Info className="w-4 h-4" />
            <AlertTitle>Testdata</AlertTitle>
            <AlertDescription>
                <p>De robotarm-endpoints zijn nog niet beschikbaar, daarom wordt testdata getoond.</p>
                {reason && <p className="text-xs text-slate-500">Reden: {reason}</p>}
            </AlertDescription>
        </Alert>
    );
}

interface SyncMessageBannerProps {
    message: SyncMessage;
    onDismiss: () => void;
}

export function SyncMessageBanner({ message, onDismiss }: SyncMessageBannerProps) {
    return (
        <Alert variant={message.kind === "error" ? "destructive" : "default"} className="mb-6">
            <Info className="w-4 h-4" />
            <AlertDescription className="flex items-center justify-between gap-4">
                <span>{message.text}</span>
                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="Melding sluiten"
                    className="cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-100"
                >
                    <X className="w-4 h-4" />
                </button>
            </AlertDescription>
        </Alert>
    );
}
