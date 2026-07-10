import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Home, Plus, Search, Download, Pencil, Trash2, Loader2 } from "lucide-react";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PageHeader, EmptyState } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { TableSkeleton } from "@/components/table-skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { exportToCsv } from "@/lib/format";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/residences")({
  component: ResidencesPage,
});

type Residence = Tables<"residences">;

const emptyForm = {
  block: "",
  floor: 0,
  unit_number: "",
  type: "apartment",
  area_sqft: 0,
  status: "vacant" as "vacant" | "occupied",
  ownership: "owner",
  owner_name: "",
};

function ResidencesPage() {
  const { role } = useAuth();
  const isAdmin = role === "admin";
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("block");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Residence | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["residences"],
    queryFn: async () => {
      const { data, error } = await supabase.from("residences").select("*");
      if (error) throw error;
      return data;
    },
  });

  const filtered = useMemo(() => {
    let list = data ?? [];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (r) =>
          r.block.toLowerCase().includes(q) ||
          r.unit_number.toLowerCase().includes(q) ||
          (r.owner_name ?? "").toLowerCase().includes(q),
      );
    }
    if (statusFilter !== "all") list = list.filter((r) => r.status === statusFilter);
    return [...list].sort((a, b) => {
      if (sortBy === "block") return a.block.localeCompare(b.block) || a.unit_number.localeCompare(b.unit_number);
      if (sortBy === "floor") return a.floor - b.floor;
      if (sortBy === "area") return (b.area_sqft ?? 0) - (a.area_sqft ?? 0);
      return 0;
    });
  }, [data, search, statusFilter, sortBy]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = { ...form, area_sqft: Number(form.area_sqft) || null, floor: Number(form.floor) };
      if (editing) {
        const { error } = await supabase.from("residences").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("residences").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["residences"] });
      setDialogOpen(false);
      toast.success(editing ? "Residence updated" : "Residence added");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to save"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("residences").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["residences"] });
      setDeleteId(null);
      toast.success("Residence removed");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to delete"),
  });

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };
  const openEdit = (r: Residence) => {
    setEditing(r);
    setForm({
      block: r.block,
      floor: r.floor,
      unit_number: r.unit_number,
      type: r.type,
      area_sqft: r.area_sqft ?? 0,
      status: r.status,
      ownership: r.ownership,
      owner_name: r.owner_name ?? "",
    });
    setDialogOpen(true);
  };

  return (
    <div>
      <PageHeader title="Residences" description="All homes, flats and units in your society." icon={Home}>
        <Button
          variant="outline"
          onClick={() =>
            exportToCsv(
              "residences.csv",
              (filtered ?? []).map((r) => ({
                Block: r.block,
                Unit: r.unit_number,
                Floor: r.floor,
                Type: r.type,
                Area: r.area_sqft,
                Status: r.status,
                Ownership: r.ownership,
                Owner: r.owner_name,
              })),
            )
          }
        >
          <Download className="h-4 w-4" /> Export
        </Button>
        {isAdmin && (
          <Button variant="hero" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add residence
          </Button>
        )}
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search block, unit or owner…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All status</SelectItem>
            <SelectItem value="occupied">Occupied</SelectItem>
            <SelectItem value="vacant">Vacant</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="block">Sort: Block</SelectItem>
            <SelectItem value="floor">Sort: Floor</SelectItem>
            <SelectItem value="area">Sort: Area</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <TableSkeleton cols={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Home}
          title="No residences found"
          description={isAdmin ? "Add your first unit to get started." : "No units match your search."}
        >
          {isAdmin && (
            <Button variant="hero" onClick={openAdd}>
              <Plus className="h-4 w-4" /> Add residence
            </Button>
          )}
        </EmptyState>
      ) : (
        <Card className="overflow-hidden border-border/60 shadow-soft">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Unit</TableHead>
                <TableHead>Floor</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Area</TableHead>
                <TableHead>Ownership</TableHead>
                <TableHead>Status</TableHead>
                {isAdmin && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={r.id} className="transition-colors hover:bg-muted/50">
                  <TableCell className="font-medium">
                    {r.block} · {r.unit_number}
                  </TableCell>
                  <TableCell>{r.floor}</TableCell>
                  <TableCell className="capitalize">{r.type}</TableCell>
                  <TableCell>{r.area_sqft ? `${r.area_sqft} sqft` : "—"}</TableCell>
                  <TableCell className="capitalize">
                    {r.ownership}
                    {r.owner_name ? ` · ${r.owner_name}` : ""}
                  </TableCell>
                  <TableCell>
                    <StatusBadge kind="occupancy" status={r.status} />
                  </TableCell>
                  {isAdmin && (
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(r)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleteId(r.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit residence" : "Add residence"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Block</Label>
              <Input value={form.block} onChange={(e) => setForm({ ...form, block: e.target.value })} placeholder="A" />
            </div>
            <div className="space-y-1.5">
              <Label>Unit number</Label>
              <Input value={form.unit_number} onChange={(e) => setForm({ ...form, unit_number: e.target.value })} placeholder="101" />
            </div>
            <div className="space-y-1.5">
              <Label>Floor</Label>
              <Input type="number" value={form.floor} onChange={(e) => setForm({ ...form, floor: Number(e.target.value) })} />
            </div>
            <div className="space-y-1.5">
              <Label>Area (sqft)</Label>
              <Input type="number" value={form.area_sqft} onChange={(e) => setForm({ ...form, area_sqft: Number(e.target.value) })} />
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="apartment">Apartment</SelectItem>
                  <SelectItem value="studio">Studio</SelectItem>
                  <SelectItem value="villa">Villa</SelectItem>
                  <SelectItem value="penthouse">Penthouse</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as "vacant" | "occupied" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="occupied">Occupied</SelectItem>
                  <SelectItem value="vacant">Vacant</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Ownership</Label>
              <Select value={form.ownership} onValueChange={(v) => setForm({ ...form, ownership: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="owner">Owner-occupied</SelectItem>
                  <SelectItem value="tenant">Tenant</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Owner / occupant name</Label>
              <Input value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button
              variant="hero"
              disabled={!form.block || !form.unit_number || saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? "Save changes" : "Add residence"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this residence?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && deleteMutation.mutate(deleteId)}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
