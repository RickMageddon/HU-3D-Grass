import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "../../ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "../../ui/dialog";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { priorityConfig } from "../lib/robotArmData";
import type { NewTaskInput, PrinterSummary, RobotArmQueuePriority } from "../types/robotArm";

export const supportedExtensions = [".stl", ".step", ".stp", ".3mf", ".obj", ".gcode", ".sl1", ".ctb", ".photon"];
const priorities: RobotArmQueuePriority[] = ["low", "normal", "high"];

export function validateNewTask(file: File | null, printerId: string, quantity: string) {
    const errors: { file?: string; printer?: string; quantity?: string } = {};
    if (!file) errors.file = "Kies een printbestand.";
    else if (!supportedExtensions.some((ext) => file.name.toLowerCase().endsWith(ext)))
        errors.file = "Dit bestandstype wordt niet ondersteund.";
    if (!printerId) errors.printer = "Kies een printer.";
    const n = Number(quantity);
    if (!Number.isInteger(n) || n < 1) errors.quantity = "Vul een heel getal van minimaal 1 in.";
    return errors;
}

interface AddTaskDialogProps {
    armId: number;
    armName: string;
    printers: PrinterSummary[];
    onSubmit: (input: NewTaskInput) => Promise<boolean>;
}

export function AddTaskDialog({ armId, armName, printers, onSubmit }: AddTaskDialogProps) {
    const [open, setOpen] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [printerId, setPrinterId] = useState("");
    const [quantity, setQuantity] = useState("1");
    const [priority, setPriority] = useState<RobotArmQueuePriority>("normal");
    const [submitted, setSubmitted] = useState(false);
    const [saving, setSaving] = useState(false);

    const errors = validateNewTask(file, printerId, quantity);
    const visibleErrors = submitted ? errors : {};

    const handleOpenChange = (next: boolean) => {
        setOpen(next);
        if (!next) {
            setFile(null);
            setPrinterId("");
            setQuantity("1");
            setPriority("normal");
            setSubmitted(false);
        }
    };

    const handleSubmit = async () => {
        setSubmitted(true);
        if (Object.keys(errors).length > 0 || !file) return;
        setSaving(true);
        const added = await onSubmit({
            robotArmId: armId,
            file,
            printerId: Number(printerId),
            quantity: Number(quantity),
            priority,
        });
        setSaving(false);
        if (added) handleOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button className="cursor-pointer gap-2 bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white">
                    <Plus className="w-4 h-4" />
                    Taak toevoegen
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Nieuwe taak toevoegen</DialogTitle>
                    <DialogDescription>Voeg een nieuwe taak toe aan de wachtrij van {armName}.</DialogDescription>
                </DialogHeader>

                <div className="grid grid-cols-1 gap-4 py-2">
                    <div className="space-y-2">
                        <Label htmlFor="task-file">Printbestand</Label>
                        <Input
                            id="task-file"
                            type="file"
                            accept={supportedExtensions.join(",")}
                            className="cursor-pointer"
                            aria-invalid={Boolean(visibleErrors.file)}
                            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                        />
                        <FieldError message={visibleErrors.file} />
                        <p className="text-xs text-slate-500">
                            Taaknaam, printduur en andere printgegevens worden automatisch uit het bestand gehaald.
                        </p>
                        <div className="flex ra-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span>Ondersteund:</span>
                            {supportedExtensions.map((ext) => (
                                <span key={ext} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700">
                                    {ext}
                                </span>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="task-printer">Gekoppelde printer</Label>
                        <Select value={printerId} onValueChange={setPrinterId}>
                            <SelectTrigger
                                id="task-printer"
                                className="w-full cursor-pointer"
                                aria-invalid={Boolean(visibleErrors.printer)}
                            >
                                <SelectValue placeholder="Selecteer een printer..." />
                            </SelectTrigger>
                            <SelectContent>
                                {printers.map((p) => (
                                    <SelectItem key={p.id} value={String(p.id)}>
                                        {p.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FieldError message={visibleErrors.printer} />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="task-quantity">Aantal</Label>
                            <Input
                                id="task-quantity"
                                type="number"
                                min={1}
                                step={1}
                                value={quantity}
                                aria-invalid={Boolean(visibleErrors.quantity)}
                                onChange={(e) => setQuantity(e.target.value)}
                            />
                            <FieldError message={visibleErrors.quantity} />
                            <p className="text-xs text-slate-500">Aantal prints om te verwerken</p>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="task-priority">Prioriteit</Label>
                            <Select value={priority} onValueChange={(v: string) => setPriority(v as RobotArmQueuePriority)}>
                                <SelectTrigger id="task-priority" className="w-full cursor-pointer">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {priorities.map((p) => (
                                        <SelectItem key={p} value={p}>
                                            {priorityConfig[p].label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-slate-500">Bepaalt de positie in de wachtrij</p>
                        </div>
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" className="cursor-pointer" onClick={() => handleOpenChange(false)}>
                        Annuleren
                    </Button>
                    <Button
                        className="cursor-pointer bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white"
                        disabled={saving}
                        onClick={handleSubmit}
                    >
                        {saving ? "Bezig…" : "Taak toevoegen"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function FieldError({ message }: { message?: string }) {
    if (!message) return null;
    return <p className="text-xs text-red-600">{message}</p>;
}
