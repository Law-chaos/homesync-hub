import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell, MessageSquareWarning, CreditCard, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import type { AppRole } from "@/lib/auth";

export function NotificationBell({ role, userId }: { role: AppRole | null; userId: string }) {
  const { data } = useQuery({
    queryKey: ["notifications", role, userId],
    queryFn: async () => {
      const items: { icon: "complaint" | "payment" | "notice"; text: string; time: string; to: string }[] =
        [];

      if (role === "admin") {
        const { data: comps } = await supabase
          .from("complaints")
          .select("title, created_at")
          .eq("status", "submitted")
          .order("created_at", { ascending: false })
          .limit(4);
        comps?.forEach((c) =>
          items.push({ icon: "complaint", text: `New complaint: ${c.title}`, time: c.created_at, to: "/complaints" }),
        );
      } else {
        const { data: comps } = await supabase
          .from("complaints")
          .select("title, status, updated_at")
          .eq("resident_id", userId)
          .neq("status", "submitted")
          .order("updated_at", { ascending: false })
          .limit(3);
        comps?.forEach((c) =>
          items.push({
            icon: "complaint",
            text: `Your complaint is ${c.status.replace("_", " ")}`,
            time: c.updated_at,
            to: "/complaints",
          }),
        );
        const { data: dues } = await supabase
          .from("payments")
          .select("description, due_date, status")
          .eq("resident_id", userId)
          .neq("status", "paid")
          .limit(3);
        dues?.forEach((p) =>
          items.push({
            icon: "payment",
            text: `Due: ${p.description || "Maintenance"}`,
            time: p.due_date ?? new Date().toISOString(),
            to: "/payments",
          }),
        );
      }

      const { data: notices } = await supabase
        .from("notices")
        .select("title, created_at")
        .order("created_at", { ascending: false })
        .limit(3);
      notices?.forEach((n) =>
        items.push({ icon: "notice", text: n.title, time: n.created_at, to: "/notices" }),
      );

      return items
        .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
        .slice(0, 6);
    },
    refetchInterval: 30000,
  });

  const count = data?.length ?? 0;
  const iconMap = { complaint: MessageSquareWarning, payment: CreditCard, notice: Megaphone };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative group" aria-label="Notifications">
          <Bell className={cn("transition-transform", count > 0 && "group-hover:animate-[shake_0.6s_ease-in-out]")} />
          {count > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 animate-scale-in items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground shadow-soft">
              <span className="absolute inset-0 rounded-full bg-destructive/60 animate-ping" />
              <span className="relative">{count}</span>
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80 p-0 origin-top animate-[slide-down_0.24s_cubic-bezier(0.22,1,0.36,1)]"
      >
        <div className="border-b px-4 py-3 font-semibold">Notifications</div>
        <div className="max-h-80 overflow-y-auto">
          {count === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">You're all caught up 🎉</p>
          )}
          {data?.map((n, i) => {
            const Icon = iconMap[n.icon];
            return (
              <Link
                key={i}
                to={n.to}
                className="flex items-start gap-3 border-b px-4 py-3 transition-colors last:border-0 hover:bg-muted/60"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{n.text}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(n.time)}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
