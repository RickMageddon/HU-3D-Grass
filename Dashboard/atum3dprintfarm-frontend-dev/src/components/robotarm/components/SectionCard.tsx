import type { ReactNode } from "react";
import { Card } from "../../ui/card";

interface SectionCardProps {
    title: string;
    description?: string;
    icon?: ReactNode;
    action?: ReactNode;
    children: ReactNode;
}

export function SectionCard({ title, description, icon, action, children }: SectionCardProps) {
    return (
        <Card className="p-6">
            <div className="flex items-start justify-between gap-4 mb-2">
                <div>
                    <h3 className="flex items-center gap-2 text-lg text-slate-900">
                        {icon}
                        {title}
                    </h3>
                    {description && <p className="text-sm text-slate-500">{description}</p>}
                </div>
                {action}
            </div>
            {children}
        </Card>
    );
}
