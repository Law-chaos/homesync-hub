import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Users, Search, Download } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader, EmptyState } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { CardsSkeleton } from "@/components/table-skeleton";
import { supabase } from "@/integrations/supabase/client";
import { exportToCsv } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/residents")({
  component: ResidentsPage,
});

function ResidentsPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const { data, isLoading } = useQuery({
    queryKey: ["residents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email, phone, approval_status, residence_id")
        .order("full_name");
      if (error) throw error;
      return data;
    },
  });

  const filtered = useMemo(() => {
    let list = data ?? [];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((r) => (r.full_name ?? "").toLowerCase().includes(q) || (r.email ?? "").toLowerCase().includes(q));
    }
    if (filter !== "all") list = list.filter((r) => r.approval_status === filter);
    return list;
  }, [data, search, filter]);

  return (
    <div>
      <PageHeader title="Residents" description="Your society's resident directory." icon={Users}>
        <Button
          variant="outline"
          onClick={() =>
            exportToCsv(
              "residents.csv",
              filtered.map((r) => ({ Name: r.full_name, Email: r.email, Phone: r.phone, Status: r.approval_status })),
            )
          }
        >
          <Download className="h-4 w-4" /> Export
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search residents…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-full sm:w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <CardsSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Users} title="No residents found" description="Nobody matches your search." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r, i) => (
            <Card
              key={r.id}
              className="card-hover animate-fade-up flex items-center gap-3 border-border/60 p-4 shadow-soft"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <Avatar className="h-11 w-11 border">
                <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                  {(r.full_name ?? r.email ?? "U")[0].toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.full_name || "Unnamed"}</p>
                <p className="truncate text-xs text-muted-foreground">{r.email}</p>
                {r.phone && <p className="truncate text-xs text-muted-foreground">{r.phone}</p>}
              </div>
              <StatusBadge kind="approval" status={r.approval_status} />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
