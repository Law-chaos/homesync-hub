import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DoorOpen, Plus, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader, EmptyState } from "@/components/page-header";
import { TableSkeleton } from "@/components/table-skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/visitors")({
  component: VisitorsPage,
});

function VisitorsPage() {
  const { role, user } = useAuth();
  const isAdmin = role === "admin";
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", purpose: "" });

  const { data, isLoading } = useQuery({
    queryKey: ["visitors", role, user?.id],
    queryFn: async () => {
      const q = supabase.from("visitors").select("*").order("entry_time", { ascending: false });
      const { data, error } = isAdmin ? await q : await q.eq("resident_id", user!.id);
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("visitors").insert({
        name: form.name,
        purpose: form.purpose,
        created_by: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["visitors"] });
      setOpen(false);
      setForm({ name: "", purpose: "" });
      toast.success("Visitor logged");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const checkout = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("visitors").update({ exit_time: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["visitors"] });
      toast.success("Checked out");
    },
  });

  return (
    <div>
      <PageHeader title="Visitors" description="Entry and exit log for your society." icon={DoorOpen}>
        {isAdmin && (
          <Button variant="hero" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Log visitor
          </Button>
        )}
      </PageHeader>

      {isLoading ? (
        <TableSkeleton cols={4} />
      ) : !data || data.length === 0 ? (
        <EmptyState icon={DoorOpen} title="No visitors logged" description="Visitor entries will appear here." />
      ) : (
        <Card className="overflow-hidden border-border/60 shadow-soft">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Visitor</TableHead>
                <TableHead>Purpose</TableHead>
                <TableHead>Entry</TableHead>
                <TableHead>Status</TableHead>
                {isAdmin && <TableHead className="text-right">Action</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((v) => (
                <TableRow key={v.id} className="transition-colors hover:bg-muted/50">
                  <TableCell className="font-medium">{v.name}</TableCell>
                  <TableCell>{v.purpose || "—"}</TableCell>
                  <TableCell>{formatDateTime(v.entry_time)}</TableCell>
                  <TableCell>
                    {v.exit_time ? (
                      <Badge variant="secondary">Left · {formatDateTime(v.exit_time)}</Badge>
                    ) : (
                      <Badge variant="success">Inside</Badge>
                    )}
                  </TableCell>
                  {isAdmin && (
                    <TableCell className="text-right">
                      {!v.exit_time && (
                        <Button variant="ghost" size="sm" onClick={() => checkout.mutate(v.id)}>
                          <LogOut className="h-4 w-4" /> Check out
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log a visitor</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Visitor name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="John Smith" />
            </div>
            <div className="space-y-1.5">
              <Label>Purpose</Label>
              <Input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="Delivery / guest" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="hero" disabled={!form.name || create.isPending} onClick={() => create.mutate()}>
              {create.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Log entry
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
