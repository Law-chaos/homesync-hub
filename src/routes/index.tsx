import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Building2,
  Home,
  Users,
  MessageSquareWarning,
  CreditCard,
  Megaphone,
  DoorOpen,
  CalendarClock,
  ShieldCheck,
  ArrowRight,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { supabase } from "@/integrations/supabase/client";
import heroImage from "@/assets/hero.jpg";

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    // Note: SSR-safe — getSession returns null server-side; redirect only fires client-side.
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/dashboard" });
  },
  component: Landing,
});

function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          obs.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return { ref, shown };
}

function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const { ref, shown } = useReveal();
  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        shown ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
      }`}
    >
      {children}
    </div>
  );
}

const features = [
  { icon: Home, title: "Residence Records", desc: "Track every flat, block and floor with live occupancy status." },
  { icon: Users, title: "Resident Directory", desc: "Searchable directory with approvals, profiles and roles." },
  { icon: MessageSquareWarning, title: "Complaints", desc: "Real-time maintenance tracking with status timelines." },
  { icon: CreditCard, title: "Payments", desc: "Log dues, download invoices and visualise collections." },
  { icon: Megaphone, title: "Notice Board", desc: "Broadcast announcements with priority pinning." },
  { icon: DoorOpen, title: "Visitor Logs", desc: "Record every entry and exit with time and purpose." },
  { icon: CalendarClock, title: "Amenity Booking", desc: "Let residents reserve the clubhouse, gym and more." },
  { icon: ShieldCheck, title: "Role-based Access", desc: "Separate secure workspaces for admins and residents." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-soft">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">HomeSync</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" asChild className="hidden sm:inline-flex">
              <Link to="/auth">Sign in</Link>
            </Button>
            <Button variant="hero" asChild>
              <Link to="/auth" search={{ mode: "signup" }}>
                Get started <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24 md:px-6">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-soft">
              <span className="h-2 w-2 rounded-full bg-success" /> Trusted by modern housing societies
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight md:text-5xl lg:text-6xl">
              Run your residence,{" "}
              <span className="bg-gradient-to-r from-primary to-chart-4 bg-clip-text text-transparent">
                effortlessly
              </span>
            </h1>
            <p className="mt-5 max-w-md text-lg text-muted-foreground">
              HomeSync brings residents, homes, complaints, payments and notices into one beautiful,
              real-time platform — for admins and residents alike.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" variant="hero" asChild>
                <Link to="/auth" search={{ mode: "signup" }}>
                  Start free <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/auth">I already have an account</Link>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {["Real-time updates", "Role-based dashboards", "Secure by design"].map((t) => (
                <span key={t} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-success" /> {t}
                </span>
              ))}
            </div>
          </div>
          <div className="animate-scale-in">
            <img
              src={heroImage}
              alt="Smart residential community connected by HomeSync"
              width={1600}
              height={1200}
              className="w-full rounded-3xl border shadow-lift"
            />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-16 md:px-6">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
              Everything your community needs
            </h2>
            <p className="mt-3 text-muted-foreground">
              One platform to manage the entire lifecycle of your residence — from move-in to
              maintenance.
            </p>
          </div>
        </Reveal>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f, i) => (
            <Reveal key={f.title} delay={i * 60}>
              <div className="card-hover h-full rounded-2xl border bg-card p-6 shadow-soft">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{f.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-20 md:px-6">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground shadow-lift">
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-primary-foreground/10 blur-2xl" />
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
              Ready to modernise your society?
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-primary-foreground/80">
              The first account created becomes the society admin. Set up your community in minutes.
            </p>
            <Button size="lg" variant="secondary" asChild className="mt-8">
              <Link to="/auth" search={{ mode: "signup" }}>
                Create your workspace <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </Reveal>
      </section>

      <footer className="border-t py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-sm text-muted-foreground md:flex-row md:px-6">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            <span className="font-semibold text-foreground">HomeSync</span>
          </div>
          <p>© {new Date().getFullYear()} HomeSync. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
