import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useCountUp } from "@/hooks/use-count-up";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: number;
  icon: LucideIcon;
  prefix?: string;
  decimals?: number;
  tone?: "primary" | "success" | "warning" | "accent";
  delay?: number;
}

const toneClasses: Record<string, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/15 text-success",
  warning: "bg-warning/20 text-warning-foreground",
  accent: "bg-accent text-accent-foreground",
};

export function StatCard({
  label,
  value,
  icon: Icon,
  prefix = "",
  decimals = 0,
  tone = "primary",
  delay = 0,
}: StatCardProps) {
  const display = useCountUp(value, 1300, decimals);
  return (
    <Card
      className="card-hover animate-fade-up border-border/60 p-5 shadow-soft"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">
            {prefix}
            {Number(display).toLocaleString()}
          </p>
        </div>
        <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl", toneClasses[tone])}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}
