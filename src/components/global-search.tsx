import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search, Home, Users, MessageSquareWarning } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole } from "@/lib/auth";

interface Result {
  id: string;
  label: string;
  sub: string;
  to: string;
}

export function GlobalSearch({ role }: { role: AppRole | null }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  useEffect(() => {
    if (query.trim().length < 1) {
      setResults([]);
      return;
    }
    let active = true;
    const run = async () => {
      const like = `%${query}%`;
      const out: Result[] = [];
      const [res, comp, prof] = await Promise.all([
        supabase
          .from("residences")
          .select("id, block, unit_number, status")
          .or(`block.ilike.${like},unit_number.ilike.${like}`)
          .limit(5),
        supabase.from("complaints").select("id, title, status").ilike("title", like).limit(5),
        role === "admin"
          ? supabase
              .from("profiles")
              .select("id, full_name, email")
              .or(`full_name.ilike.${like},email.ilike.${like}`)
              .limit(5)
          : Promise.resolve({ data: [] as never[] }),
      ]);
      (res.data ?? []).forEach((r) =>
        out.push({
          id: r.id,
          label: `${r.block} · Unit ${r.unit_number}`,
          sub: `Residence · ${r.status}`,
          to: "/residences",
        }),
      );
      (comp.data ?? []).forEach((c) =>
        out.push({ id: c.id, label: c.title, sub: `Complaint · ${c.status}`, to: "/complaints" }),
      );
      ((prof.data ?? []) as { id: string; full_name: string | null; email: string | null }[]).forEach(
        (p) =>
          out.push({
            id: p.id,
            label: p.full_name || p.email || "Resident",
            sub: "Resident",
            to: "/residents",
          }),
      );
      if (active) setResults(out);
    };
    const t = setTimeout(run, 220);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [query, role]);

  const go = (to: string) => {
    setOpen(false);
    setQuery("");
    navigate({ to });
  };

  const iconFor = (sub: string) =>
    sub.startsWith("Residence")
      ? Home
      : sub.startsWith("Complaint")
        ? MessageSquareWarning
        : Users;

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="h-9 w-full max-w-xs justify-start gap-2 text-muted-foreground md:w-64"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 text-left text-sm">Search…</span>
        <kbd className="hidden rounded border bg-muted px-1.5 text-[10px] font-medium sm:inline">
          ⌘K
        </kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search residents, homes, complaints…"
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          {results.length > 0 && (
            <CommandGroup heading="Results">
              {results.map((r) => {
                const Icon = iconFor(r.sub);
                return (
                  <CommandItem key={`${r.to}-${r.id}`} value={`${r.label} ${r.id}`} onSelect={() => go(r.to)}>
                    <Icon className="mr-2 h-4 w-4 text-muted-foreground" />
                    <span>{r.label}</span>
                    <span className="ml-auto text-xs text-muted-foreground">{r.sub}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
