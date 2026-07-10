import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  MessageSquareWarning,
  Plus,
  Loader2,
  Search,
  Star,
  Check,
  Clock,
  CircleDot,
} from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader, EmptyState } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/complaints")({
  component: ComplaintsPage,
});

type Complaint = Tables<"complaints">;
const CATEGORIES = ["general", "plumbing", "electrical", "cleaning", "security", "elevator", "parking"];
const STEPS = [
  { key: "submitted", label: "Submitted", icon: CircleDot },
  { key: "in_progress", label: "In Progress", icon: Clock },
  { key: "resolved", label: "Resolved", icon: Check },
];

function Timeline({ status }: { status: string }) {
  const activeIndex = STEPS.findIndex((s) => s.key === status);
  const pct = activeIndex <= 0 ? 0 : (activeIndex / (STEPS.length - 1)) * 100;
  return (
    <div className="relative mt-4 flex justify-between">
      <div className="absolute left-0 right-0 top-4 h-1 rounded-full bg-muted" />
      <div
        className="absolute left-0 top-4 h-1 rounded-full bg-primary transition-all duration-700"
        style={{ width: `${pct}%` }}
      />
      {STEPS.map((s, i) => {
        const done = i <= activeIndex;
        const Icon = s.icon;
        return (
          <div key={s.key} className="relative z-10 flex flex-col items-center gap-1.5">
            <div
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full border-2 transition-all duration-500",
                done
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-muted bg-background text-muted-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
            </div>
            <span className={cn("text-xs font-medium", done ? "text-foreground" : "text-muted-foreground")}>
              {s.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ComplaintsPage() {
  const { role, user } = useAuth();
  const isAdmin = role === "admin";
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [catFilter, setCatFilter] = useState("all");
  const [form, setForm] = useState({ category: "general", title: "", description: "" });

  const { data, isLoading } = useQuery({
    queryKey: ["complaints", role, user?.id],
    queryFn: async () => {
      const query = supabase.from("complaints").select("*").order("created_at", { ascending: false });
      const { data, error } = isAdmin ? await query : await query.eq("resident_id", user!.id);
      if (error) throw error;
      return data;
    },
  });

  const filtered = useMemo(() => {
    let list = data ?? [];
    if (search) list = list.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()));
    if (statusFilter !== "all") list = list.filter((c) => c.status === statusFilter);
    if (catFilter !== "all") list = list.filter((c) => c.category === catFilter);
    return list;
  }, [data, search, statusFilter, catFilter]);

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("complaints").insert({
        resident_id: user!.id,
        category: form.category,
        title: form.title,
        description: form.description,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["complaints"] });
      setOpen(false);
      setForm({ category: "general", title: "", description: "" });
      toast.success("Complaint submitted");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status, assigned_to }: { id: string; status?: string; assigned_to?: string }) => {
      const patch: Partial<Pick<Complaint, "status" | "assigned_to">> = {};
      if (status) patch.status = status as Complaint["status"];
      if (assigned_to !== undefined) patch.assigned_to = assigned_to;
      const { error } = await supabase.from("complaints").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["complaints"] });
      toast.success("Complaint updated");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const rate = useMutation({
    mutationFn: async ({ id, rating }: { id: string; rating: number }) => {
      const { error } = await supabase.from("complaints").update({ rating }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["complaints"] });
      toast.success("Thanks for your feedback!");
    },
  });

  return (
    <div>
      <PageHeader
        title="Complaints"
        description={isAdmin ? "Track and resolve maintenance requests." : "Raise and track your requests."}
        icon={MessageSquareWarning}
      >
        {!isAdmin && (
          <Button variant="hero" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> New complaint
          </Button>
        )}
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search complaints…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All status</SelectItem>
            <SelectItem value="submitted">Submitted</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
          </SelectContent>
        </Select>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-full sm:w-40 capitalize"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-muted" style={{ animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={MessageSquareWarning}
          title="No complaints"
          description={isAdmin ? "No complaints match your filters." : "You haven't raised any complaints."}
        >
          {!isAdmin && (
            <Button variant="hero" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> New complaint
            </Button>
          )}
        </EmptyState>
      ) : (
        <div className="space-y-4">
          {filtered.map((c, i) => (
            <ComplaintCard
              key={c.id}
              complaint={c}
              index={i}
              isAdmin={isAdmin}
              onStatus={(status) => updateStatus.mutate({ id: c.id, status })}
              onAssign={(assigned_to) => updateStatus.mutate({ id: c.id, assigned_to })}
              onRate={(rating) => rate.mutate({ id: c.id, rating })}
            />
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Raise a complaint</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger className="capitalize"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Leaking tap in kitchen" />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={4} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="hero" disabled={!form.title || !form.description || create.isPending} onClick={() => create.mutate()}>
              {create.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Submit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ComplaintCard({
  complaint,
  index,
  isAdmin,
  onStatus,
  onAssign,
  onRate,
}: {
  complaint: Complaint;
  index: number;
  isAdmin: boolean;
  onStatus: (s: string) => void;
  onAssign: (a: string) => void;
  onRate: (r: number) => void;
}) {
  const [assignee, setAssignee] = useState(complaint.assigned_to ?? "");
  return (
    <Card className="animate-fade-up border-border/60 p-5 shadow-soft" style={{ animationDelay: `${index * 60}ms` }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold">{complaint.title}</h3>
            <StatusBadge kind="complaint" status={complaint.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{complaint.description}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 text-xs text-muted-foreground">
            <span className="capitalize">Category: {complaint.category}</span>
            <span>Raised: {formatDate(complaint.created_at)}</span>
            {complaint.assigned_to && <span>Assigned to: {complaint.assigned_to}</span>}
          </div>
        </div>
      </div>

      <Timeline status={complaint.status} />

      {isAdmin && (
        <div className="mt-5 flex flex-wrap items-end gap-3 border-t pt-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Update status</Label>
            <Select value={complaint.status} onValueChange={onStatus}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Assign to</Label>
            <Input value={assignee} onChange={(e) => setAssignee(e.target.value)} placeholder="Vendor / staff" className="w-48" />
          </div>
          <Button variant="outline" onClick={() => onAssign(assignee)}>Save assignment</Button>
        </div>
      )}

      {!isAdmin && complaint.status === "resolved" && (
        <div className="mt-5 flex items-center gap-3 border-t pt-4">
          <span className="text-sm font-medium">Rate resolution:</span>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => onRate(n)} className="transition-transform hover:scale-125" aria-label={`Rate ${n}`}>
                <Star
                  className={cn(
                    "h-5 w-5",
                    complaint.rating && n <= complaint.rating
                      ? "fill-warning text-warning"
                      : "text-muted-foreground",
                  )}
                />
              </button>
            ))}
          </div>
          {complaint.rating && <span className="text-xs text-muted-foreground">Thanks for rating!</span>}
        </div>
      )}
    </Card>
  );
}
