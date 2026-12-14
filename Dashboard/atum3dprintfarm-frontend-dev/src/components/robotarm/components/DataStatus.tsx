import { AlertTriangle, Loader2, RotateCw, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "../../ui/alert";
import { Button } from "../../ui/button";
import { Card } from "../../ui/card";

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

interface ErrorStateProps {
    message: string;
    onRetry: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
    return (
        <Alert variant="destructive">
            <AlertTriangle className="w-4 h-4" />
            <AlertTitle>Robotarmgegevens konden niet worden geladen</AlertTitle>
            <AlertDescription>
                <p>{message}</p>
                <Button variant="outline" onClick={onRetry} className="cursor-pointer mt-2 gap-2">
                    <RotateCw className="w-4 h-4" />
                    Opnieuw proberen
                </Button>
            </AlertDescription>
        </Alert>
    );
}

interface SyncMessageBannerProps {
    message: string;
    onDismiss: () => void;
}

export function SyncMessageBanner({ message, onDismiss }: SyncMessageBannerProps) {
    return (
        <Alert variant="destructive" className="mb-6">
            <AlertTriangle className="w-4 h-4" />
            <AlertDescription className="flex items-center justify-between gap-4">
                <span>{message}</span>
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
