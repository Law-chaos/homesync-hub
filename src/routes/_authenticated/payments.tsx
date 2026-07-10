import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CreditCard, Plus, Loader2, Download, Check } from "lucide-react";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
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
import { TableSkeleton } from "@/components/table-skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { formatCurrency, formatDate, printHtmlDocument } from "@/lib/format";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/payments")({
  component: PaymentsPage,
});

type Payment = Tables<"payments">;

function PaymentsPage() {
  const { role, user, profile } = useAuth();
  const isAdmin = role === "admin";
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [residents, setResidents] = useState<{ id: string; full_name: string | null; email: string | null }[]>([]);
  const [form, setForm] = useState({ resident_id: "", amount: 0, type: "maintenance", description: "", due_date: "" });

  const { data, isLoading } = useQuery({
    queryKey: ["payments", role, user?.id],
    queryFn: async () => {
      const q = supabase.from("payments").select("*").order("created_at", { ascending: false });
      const { data, error } = isAdmin ? await q : await q.eq("resident_id", user!.id);
      if (error) throw error;
      return data;
    },
  });

  const openDialog = async () => {
    const { data } = await supabase.from("profiles").select("id, full_name, email").eq("approval_status", "approved");
    setResidents(data ?? []);
    setForm({ resident_id: "", amount: 0, type: "maintenance", description: "", due_date: "" });
    setOpen(true);
  };

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("payments").insert({
        resident_id: form.resident_id,
        amount: form.amount,
        type: form.type,
        description: form.description,
        due_date: form.due_date || null,
        status: "pending",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      setOpen(false);
      toast.success("Payment logged");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("payments")
        .update({ status: status as Payment["status"], paid_date: status === "paid" ? new Date().toISOString().slice(0, 10) : null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      toast.success("Payment updated");
    },
  });

  const chart = useMemo(() => {
    const now = new Date();
    const buckets: { month: string; total: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const next = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const total = (data ?? [])
        .filter((p) => p.status === "paid" && p.paid_date && new Date(p.paid_date) >= d && new Date(p.paid_date) < next)
        .reduce((s, p) => s + Number(p.amount), 0);
      buckets.push({ month: d.toLocaleDateString("en-US", { month: "short" }), total });
    }
    return buckets;
  }, [data]);

  const invoice = (p: Payment) => {
    printHtmlDocument(
      `Invoice ${p.id.slice(0, 8)}`,
      `<h1>HomeSync</h1><p class="muted">Payment Invoice</p>
       <p style="margin-top:24px"><span class="badge">${p.status.toUpperCase()}</span></p>
       <table>
        <tr><th>Resident</th><td>${profile?.full_name ?? profile?.email ?? ""}</td></tr>
        <tr><th>Description</th><td>${p.description ?? p.type}</td></tr>
        <tr><th>Type</th><td>${p.type}</td></tr>
        <tr><th>Due date</th><td>${p.due_date ? formatDate(p.due_date) : "—"}</td></tr>
        <tr><th>Paid date</th><td>${p.paid_date ? formatDate(p.paid_date) : "—"}</td></tr>
       </table>
       <p style="margin-top:24px" class="total">Total: ${formatCurrency(Number(p.amount))}</p>`,
    );
  };

  return (
    <div>
      <PageHeader title="Payments" description={isAdmin ? "Log dues and track collections." : "Your maintenance & rent history."} icon={CreditCard}>
        {isAdmin && (
          <Button variant="hero" onClick={openDialog}>
            <Plus className="h-4 w-4" /> Log payment
          </Button>
        )}
      </PageHeader>

      {isAdmin && (
        <Card className="mb-6 animate-fade-up border-border/60 p-5 shadow-soft">
          <h3 className="mb-4 font-semibold">Monthly Collections</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart}>
                <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} tickFormatter={(v) => `₹${v >= 1000 ? `${v / 1000}k` : v}`} />
                <RTooltip
                  cursor={{ fill: "var(--muted)" }}
                  formatter={(v: number) => [formatCurrency(v), "Collected"]}
                  contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", background: "var(--popover)", color: "var(--popover-foreground)" }}
                />
                <Bar dataKey="total" radius={[8, 8, 0, 0]} animationDuration={900}>
                  {chart.map((_, i) => (
                    <Cell key={i} fill="var(--primary)" />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {isLoading ? (
        <TableSkeleton cols={5} />
      ) : !data || data.length === 0 ? (
        <EmptyState icon={CreditCard} title="No payments yet" description={isAdmin ? "Log the first maintenance due." : "You have no dues. Great!"} />
      ) : (
        <Card className="overflow-hidden border-border/60 shadow-soft">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Description</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Due</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((p) => (
                <TableRow key={p.id} className="transition-colors hover:bg-muted/50">
                  <TableCell className="font-medium">
                    {p.description || p.type}
                    <span className="ml-2 text-xs capitalize text-muted-foreground">· {p.type}</span>
                  </TableCell>
                  <TableCell className="font-semibold tabular-nums">{formatCurrency(Number(p.amount))}</TableCell>
                  <TableCell>{formatDate(p.due_date)}</TableCell>
                  <TableCell><StatusBadge kind="payment" status={p.status} /></TableCell>
                  <TableCell className="text-right">
                    {isAdmin ? (
                      <Select value={p.status} onValueChange={(v) => setStatus.mutate({ id: p.id, status: v })}>
                        <SelectTrigger className="ml-auto w-32"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="paid">Paid</SelectItem>
                          <SelectItem value="overdue">Overdue</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => invoice(p)}>
                        <Download className="h-4 w-4" /> Invoice
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log a payment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Resident</Label>
              <Select value={form.resident_id} onValueChange={(v) => setForm({ ...form, resident_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select resident" /></SelectTrigger>
                <SelectContent>
                  {residents.map((r) => (
                    <SelectItem key={r.id} value={r.id}>{r.full_name || r.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Amount (₹)</Label>
                <Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="maintenance">Maintenance</SelectItem>
                    <SelectItem value="rent">Rent</SelectItem>
                    <SelectItem value="amenity">Amenity</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="March maintenance" />
            </div>
            <div className="space-y-1.5">
              <Label>Due date</Label>
              <Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="hero" disabled={!form.resident_id || !form.amount || create.isPending} onClick={() => create.mutate()}>
              {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Log payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
