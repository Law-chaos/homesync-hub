import { useState, type ReactNode } from "react";
import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Home,
  Users,
  UserCheck,
  MessageSquareWarning,
  CreditCard,
  Megaphone,
  DoorOpen,
  CalendarClock,
  User,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Loader2,
  Building2,
} from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { GlobalSearch } from "@/components/global-search";
import { NotificationBell } from "@/components/notification-bell";

interface NavItem {
  to: string;
  label: string;
  icon: typeof Home;
  roles: ("admin" | "resident")[];
}

const navItems: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "resident"] },
  { to: "/residences", label: "Residences", icon: Home, roles: ["admin", "resident"] },
  { to: "/residents", label: "Residents", icon: Users, roles: ["admin"] },
  { to: "/approvals", label: "Approvals", icon: UserCheck, roles: ["admin"] },
  { to: "/complaints", label: "Complaints", icon: MessageSquareWarning, roles: ["admin", "resident"] },
  { to: "/payments", label: "Payments", icon: CreditCard, roles: ["admin", "resident"] },
  { to: "/notices", label: "Notices", icon: Megaphone, roles: ["admin", "resident"] },
  { to: "/visitors", label: "Visitors", icon: DoorOpen, roles: ["admin", "resident"] },
  { to: "/amenities", label: "Amenities", icon: CalendarClock, roles: ["admin", "resident"] },
  { to: "/profile", label: "Profile", icon: User, roles: ["admin", "resident"] },
];

function initials(name?: string | null, email?: string | null) {
  if (name) {
    return name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }
  return (email?.[0] ?? "U").toUpperCase();
}

function NavLinks({
  collapsed,
  role,
  onNavigate,
}: {
  collapsed: boolean;
  role: "admin" | "resident" | null;
  onNavigate?: () => void;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const items = navItems.filter((i) => (role ? i.roles.includes(role) : false));
  return (
    <nav className="flex flex-col gap-1 px-3">
      {items.map((item) => {
        const active = pathname === item.to;
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
              active
                ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-soft"
                : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
            title={collapsed ? item.label : undefined}
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span
              className={cn(
                "whitespace-nowrap transition-all duration-200",
                collapsed && "w-0 overflow-hidden opacity-0",
              )}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

function Brand({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 px-5 py-5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-soft">
        <Building2 className="h-5 w-5" />
      </div>
      <span
        className={cn(
          "text-lg font-bold tracking-tight transition-all duration-200",
          collapsed && "w-0 overflow-hidden opacity-0",
        )}
      >
        HomeSync
      </span>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, role, user, loading, signOut } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const handleSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    toast.success("Signed out");
    navigate({ to: "/auth", replace: true });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  // Pending / rejected residents get a gated screen
  if (role === "resident" && profile && profile.approval_status !== "approved") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md animate-fade-up rounded-3xl border bg-card p-8 text-center shadow-lift">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-warning/20 text-warning-foreground">
            <UserCheck className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-semibold">
            {profile.approval_status === "pending" ? "Awaiting approval" : "Registration declined"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {profile.approval_status === "pending"
              ? "Your account is pending approval from your society admin. You'll get full access once approved."
              : "Your registration was declined. Please contact your society administrator for assistance."}
          </p>
          <Button variant="outline" className="mt-6" onClick={handleSignOut}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r bg-sidebar transition-[width] duration-300 ease-in-out md:flex",
          collapsed ? "w-[76px]" : "w-64",
        )}
      >
        <Brand collapsed={collapsed} />
        <div className="flex-1 overflow-y-auto pb-4">
          <NavLinks collapsed={collapsed} role={role} />
        </div>
        <div className="border-t p-3">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-3 text-muted-foreground"
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
            {!collapsed && <span>Collapse</span>}
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-md md:px-6">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <Brand />
              <NavLinks collapsed={false} role={role} onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>

          <div className="flex-1">
            <GlobalSearch role={role} />
          </div>

          <ThemeToggle />
          {user && <NotificationBell role={role} userId={user.id} />}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 rounded-full outline-none transition-transform hover:scale-105">
                <Avatar className="h-9 w-9 border">
                  <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                    {initials(profile?.full_name, profile?.email)}
                  </AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <p className="truncate font-medium">{profile?.full_name || "Account"}</p>
                <p className="truncate text-xs font-normal text-muted-foreground">{profile?.email}</p>
                <span className="mt-1 inline-block rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                  {role}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate({ to: "/profile" })}>
                <User className="h-4 w-4" /> Profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleSignOut}>
                <LogOut className="h-4 w-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {/* Page content with transition keyed on route */}
        <main key={pathname} className="flex-1 animate-fade-up p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
