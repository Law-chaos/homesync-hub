import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Home,
  Users,
  MessageSquareWarning,
  CreditCard,
  Megaphone,
  ArrowRight,
  TrendingUp,
  Pin,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { CardsSkeleton } from "@/components/table-skeleton";
import { PageHeader } from "@/components/page-header";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { formatCurrency, formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

function monthKey(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short" });
}

const CATEGORY_COLORS = [
  "hsl(238 84% 60%)", // indigo
  "hsl(158 74% 42%)", // emerald
  "hsl(38 92% 55%)",  // amber
  "hsl(340 82% 60%)", // rose
  "hsl(199 89% 52%)", // sky
  "hsl(262 83% 62%)", // violet
  "hsl(174 72% 42%)", // teal
];


function Dashboard() {
  const { role, user, profile } = useAuth();
  return role === "admin" ? (
    <AdminDashboard />
  ) : (
    <ResidentDashboard userId={user!.id} name={profile?.full_name} />
  );
}

function AdminDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: async () => {
      const [residences, residents, complaints, payments, notices] = await Promise.all([
        supabase.from("residences").select("id", { count: "exact", head: true }),
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("complaints").select("id, title, status, category, created_at").order("created_at", { ascending: false }),
        supabase.from("payments").select("amount, status, paid_date, created_at"),
        supabase.from("notices").select("id, title, priority, pinned, created_at").order("created_at", { ascending: false }).limit(4),
      ]);

      const pendingComplaints =
        complaints.data?.filter((c) => c.status !== "resolved").length ?? 0;


      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthlyCollected =
        payments.data
          ?.filter((p) => p.status === "paid" && p.paid_date && new Date(p.paid_date) >= monthStart)
          .reduce((s, p) => s + Number(p.amount), 0) ?? 0;

      // last 6 months collections
      const buckets: { month: string; total: number }[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const next = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
        const total =
          payments.data
            ?.filter(
              (p) =>
                p.status === "paid" &&
                p.paid_date &&
                new Date(p.paid_date) >= d &&
                new Date(p.paid_date) < next,
            )
            .reduce((s, p) => s + Number(p.amount), 0) ?? 0;
        buckets.push({ month: monthKey(d), total });
      }

      const categoryCounts = new Map<string, number>();
      for (const c of complaints.data ?? []) {
        const key = (c.category ?? "other") as string;
        categoryCounts.set(key, (categoryCounts.get(key) ?? 0) + 1);
      }
      const categories = Array.from(categoryCounts, ([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);

      return {
        residences: residences.count ?? 0,
        residents: residents.count ?? 0,
        pendingComplaints,
        monthlyCollected,
        chart: buckets,
        categories,
        recentComplaints: complaints.data?.slice(0, 5) ?? [],
        notices: notices.data ?? [],
      };
    },
  });


  return (
    <div>
      <PageHeader title="Overview" description="A live snapshot of your community." />
      {isLoading || !data ? (
        <CardsSkeleton />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Residences" value={data.residences} icon={Home} tone="primary" delay={0} />
          <StatCard label="Total Residents" value={data.residents} icon={Users} tone="accent" delay={80} />
          <StatCard
            label="Pending Complaints"
            value={data.pendingComplaints}
            icon={MessageSquareWarning}
            tone="warning"
            delay={160}
          />
          <StatCard
            label="Collected This Month"
            value={data.monthlyCollected}
            icon={CreditCard}
            tone="success"
            prefix="₹"
            delay={240}
          />
        </div>
      )}

      {data && (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <Card className="animate-fade-up border-border/60 p-5 shadow-soft lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Monthly Collections</h3>
                <p className="text-sm text-muted-foreground">Payment trend over the last 6 months</p>
              </div>
              <div className="flex items-center gap-1 text-sm text-success">
                <TrendingUp className="h-4 w-4" /> Trend
              </div>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.chart} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="collectionsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${v / 1000}k` : v}`}
                  />
                  <RTooltip
                    cursor={{ stroke: "var(--primary)", strokeOpacity: 0.3 }}
                    formatter={(v: number) => [formatCurrency(v), "Collected"]}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      background: "var(--popover)",
                      color: "var(--popover-foreground)",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    fill="url(#collectionsFill)"
                    dot={{ r: 4, fill: "var(--primary)", strokeWidth: 2, stroke: "var(--background)" }}
                    activeDot={{ r: 6 }}
                    isAnimationActive
                    animationDuration={900}
                    animationEasing="ease-out"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="animate-fade-up border-border/60 p-5 shadow-soft" style={{ animationDelay: "80ms" }}>
            <div className="mb-4">
              <h3 className="font-semibold">Complaints by Category</h3>
              <p className="text-sm text-muted-foreground">Breakdown of all filed issues</p>
            </div>
            {data.categories.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                No complaints yet.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <RTooltip
                      formatter={(v: number, n: string) => [`${v} complaint${v === 1 ? "" : "s"}`, n]}
                      contentStyle={{
                        borderRadius: 12,
                        border: "1px solid var(--border)",
                        background: "var(--popover)",
                        color: "var(--popover-foreground)",
                        textTransform: "capitalize",
                      }}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={32}
                      iconType="circle"
                      wrapperStyle={{ fontSize: 12, textTransform: "capitalize" }}
                    />
                    <Pie
                      data={data.categories}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={45}
                      outerRadius={80}
                      paddingAngle={3}
                      stroke="var(--background)"
                      strokeWidth={2}
                      isAnimationActive
                      animationDuration={900}
                      animationEasing="ease-out"
                    >
                      {data.categories.map((_, i) => (
                        <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>
      )}

      {data && (
        <Card className="mt-6 animate-fade-up border-border/60 p-5 shadow-soft">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold">Latest Notices</h3>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/notices">
                All <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {data.notices.length === 0 && (
              <p className="col-span-full py-6 text-center text-sm text-muted-foreground">No notices yet.</p>
            )}
            {data.notices.map((n) => (
              <div key={n.id} className="flex items-start gap-3 rounded-xl border p-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  {n.pinned ? <Pin className="h-4 w-4" /> : <Megaphone className="h-4 w-4" />}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{n.title}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(n.created_at)}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}


      {data && (
        <Card className="mt-6 animate-fade-up border-border/60 p-5 shadow-soft">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold">Recent Complaints</h3>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/complaints">
                Manage <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="divide-y">
            {data.recentComplaints.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">No complaints filed yet.</p>
            )}
            {data.recentComplaints.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{c.title}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(c.created_at)}</p>
                </div>
                <StatusBadge kind="complaint" status={c.status} />
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function ResidentDashboard({ userId, name }: { userId: string; name?: string | null }) {
  const { data, isLoading } = useQuery({
    queryKey: ["resident-dashboard", userId],
    queryFn: async () => {
      const [complaints, payments, notices] = await Promise.all([
        supabase.from("complaints").select("id, title, status, created_at").eq("resident_id", userId).order("created_at", { ascending: false }),
        supabase.from("payments").select("amount, status").eq("resident_id", userId),
        supabase.from("notices").select("id, title, priority, pinned, created_at").order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(4),
      ]);
      const open = complaints.data?.filter((c) => c.status !== "resolved").length ?? 0;
      const dues =
        payments.data?.filter((p) => p.status !== "paid").reduce((s, p) => s + Number(p.amount), 0) ?? 0;
      const paid =
        payments.data?.filter((p) => p.status === "paid").reduce((s, p) => s + Number(p.amount), 0) ?? 0;
      return {
        openComplaints: open,
        totalComplaints: complaints.data?.length ?? 0,
        dues,
        paid,
        recentComplaints: complaints.data?.slice(0, 5) ?? [],
        notices: notices.data ?? [],
      };
    },
  });

  return (
    <div>
      <PageHeader
        title={`Welcome${name ? `, ${name.split(" ")[0]}` : ""} 👋`}
        description="Here's what's happening in your home."
      />
      {isLoading || !data ? (
        <CardsSkeleton count={3} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard label="Open Complaints" value={data.openComplaints} icon={MessageSquareWarning} tone="warning" />
          <StatCard label="Outstanding Dues" value={data.dues} icon={CreditCard} tone="primary" prefix="₹" delay={80} />
          <StatCard label="Total Paid" value={data.paid} icon={CreditCard} tone="success" prefix="₹" delay={160} />
        </div>
      )}

      {data && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card className="animate-fade-up border-border/60 p-5 shadow-soft">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold">My Complaints</h3>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/complaints">
                  All <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <div className="divide-y">
              {data.recentComplaints.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No complaints yet. Everything running smoothly!
                </p>
              )}
              {data.recentComplaints.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{c.title}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(c.created_at)}</p>
                  </div>
                  <StatusBadge kind="complaint" status={c.status} />
                </div>
              ))}
            </div>
          </Card>

          <Card className="animate-fade-up border-border/60 p-5 shadow-soft" style={{ animationDelay: "80ms" }}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold">Notice Board</h3>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/notices">
                  All <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <div className="space-y-3">
              {data.notices.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">No notices yet.</p>
              )}
              {data.notices.map((n) => (
                <div key={n.id} className="flex items-start gap-3 rounded-xl border p-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    {n.pinned ? <Pin className="h-4 w-4" /> : <Megaphone className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{n.title}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(n.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
