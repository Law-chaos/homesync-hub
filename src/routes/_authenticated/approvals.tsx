import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { UserCheck, Check, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { PageHeader, EmptyState } from "@/components/page-header";
import { CardsSkeleton } from "@/components/table-skeleton";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/approvals")({
  component: ApprovalsPage,
});

function ApprovalsPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["approvals"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email, phone, created_at")
        .eq("approval_status", "pending")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const decide = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "approved" | "rejected" }) => {
      const { error } = await supabase.from("profiles").update({ approval_status: status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["approvals"] });
      qc.invalidateQueries({ queryKey: ["residents"] });
      toast.success(v.status === "approved" ? "Resident approved" : "Registration declined");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <div>
      <PageHeader title="Approvals" description="Review new resident registration requests." icon={UserCheck} />
      {isLoading ? (
        <CardsSkeleton count={3} />
      ) : !data || data.length === 0 ? (
        <EmptyState icon={UserCheck} title="No pending requests" description="You're all caught up." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.map((r, i) => (
            <Card
              key={r.id}
              className="animate-fade-up flex items-center gap-4 border-border/60 p-5 shadow-soft"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <Avatar className="h-12 w-12 border">
                <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                  {(r.full_name ?? r.email ?? "U")[0].toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.full_name || "Unnamed"}</p>
                <p className="truncate text-xs text-muted-foreground">{r.email}</p>
                <p className="text-xs text-muted-foreground">Requested {formatDate(r.created_at)}</p>
              </div>
              <div className="flex flex-col gap-2">
                <Button variant="success" size="sm" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, status: "approved" })}>
                  <Check className="h-4 w-4" /> Approve
                </Button>
                <Button variant="outline" size="sm" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, status: "rejected" })}>
                  <X className="h-4 w-4" /> Decline
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
