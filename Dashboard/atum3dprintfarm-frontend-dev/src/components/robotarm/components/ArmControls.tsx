import { Pause, Play, Square } from "lucide-react";
import { Button } from "../../ui/button";
import { describeTask } from "../lib/robotArmData";
import type { QueueEntry } from "../types/robotArm";
import { ConfirmDialog } from "./ConfirmDialog";

interface ArmControlsProps {
    task: QueueEntry | undefined;
    busy: boolean;
    onPause: () => void;
    onResume: () => void;
    onStop: () => void;
}

export function ArmControls({ task, busy, onPause, onResume, onStop }: ArmControlsProps) {
    const paused = task?.item.status === "paused";
    const disabled = !task || busy;
    return (
        <div className="flex gap-2">
            {paused ? (
                <Button
                    variant="outline"
                    onClick={onResume}
                    disabled={disabled}
                    className="cursor-pointer text-green-700 border-green-200 hover:text-green-800"
                >
                    <Play className="w-4 h-4" />
                    Hervat
                </Button>
            ) : (
                <Button
                    variant="outline"
                    onClick={onPause}
                    disabled={disabled}
                    className="cursor-pointer text-[var(--brand-blue)] border-[var(--brand-blue-light)] hover:text-[var(--brand-blue-dark)]"
                >
                    <Pause className="w-4 h-4" />
                    Pauzeer
                </Button>
            )}
            <ConfirmDialog
                trigger={
                    <Button
                        variant="outline"
                        disabled={disabled}
                        className="cursor-pointer text-red-600 border-red-200 hover:text-red-700"
                    >
                        <Square className="w-4 h-4" />
                        Stop
                    </Button>
                }
                title="Taak stoppen?"
                description={
                    <>
                        De huidige taak ({describeTask(task)}) wordt geannuleerd en verplaatst naar de
                        taakgeschiedenis. Dit kan niet ongedaan worden gemaakt.
                    </>
                }
                confirmLabel="Stop taak"
                onConfirm={onStop}
            />
        </div>
    );
}
