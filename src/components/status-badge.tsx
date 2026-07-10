import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const complaintMap: Record<string, { label: string; variant: "warning" | "info" | "success" }> = {
  submitted: { label: "Submitted", variant: "warning" },
  in_progress: { label: "In Progress", variant: "info" },
  resolved: { label: "Resolved", variant: "success" },
};

const paymentMap: Record<string, { label: string; variant: "success" | "warning" | "destructive" }> = {
  paid: { label: "Paid", variant: "success" },
  pending: { label: "Pending", variant: "warning" },
  overdue: { label: "Overdue", variant: "destructive" },
};

const approvalMap: Record<string, { label: string; variant: "success" | "warning" | "destructive" }> = {
  approved: { label: "Approved", variant: "success" },
  pending: { label: "Pending", variant: "warning" },
  rejected: { label: "Rejected", variant: "destructive" },
};

const occupancyMap: Record<string, { label: string; variant: "info" | "secondary" }> = {
  occupied: { label: "Occupied", variant: "info" },
  vacant: { label: "Vacant", variant: "secondary" },
};

const maps = {
  complaint: complaintMap,
  payment: paymentMap,
  approval: approvalMap,
  occupancy: occupancyMap,
} as const;

export function StatusBadge({
  kind,
  status,
  className,
}: {
  kind: keyof typeof maps;
  status: string;
  className?: string;
}) {
  const entry = (maps[kind] as Record<string, { label: string; variant: string }>)[status];
  if (!entry) return <Badge variant="secondary">{status}</Badge>;
  return (
    <Badge variant={entry.variant as never} className={cn("capitalize", className)}>
      {entry.label}
    </Badge>
  );
}
