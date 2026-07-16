import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  Plus,
  Loader2,
  Trash2,
  CheckCircle2,
  Clock,
  History,
  Dumbbell,
  Car,
  Home,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { format, isBefore, startOfDay } from "date-fns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { PageHeader, EmptyState } from "@/components/page-header";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/amenities")({
  component: AmenitiesPage,
});

const TIME_SLOTS = [
  "06:00", "07:00", "08:00", "09:00", "10:00", "11:00",
  "12:00", "13:00", "14:00", "15:00", "16:00", "17:00",
  "18:00", "19:00", "20:00", "21:00",
];

function iconFor(name: string) {
  const n = name.toLowerCase();
  if (n.includes("gym")) return Dumbbell;
  if (n.includes("park")) return Car;
  if (n.includes("club") || n.includes("hall")) return Home;
  return Sparkles;
}

interface BookingRow {
  id: string;
  amenity_id: string;
  resident_id: string;
  slot_start: string;
  slot_end: string;
  amenities: { name: string } | null;
}

function AmenitiesPage() {
  const { role, user } = useAuth();
  const isAdmin = role === "admin";
  const qc = useQueryClient();

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [selectedAmenity, setSelectedAmenity] = useState<{ id: string; name: string } | null>(null);
  const [date, setDate] = useState<Date | undefined>(undefined);
  const [startSlot, setStartSlot] = useState<string | null>(null);
  const [endSlot, setEndSlot] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<null | { amenity: string; start: Date; end: Date }>(null);

  const { data: amenities, isLoading } = useQuery({
    queryKey: ["amenities"],
    queryFn: async () => {
      const { data, error } = await supabase.from("amenities").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: bookings } = useQuery({
    queryKey: ["bookings", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select("id, amenity_id, resident_id, slot_start, slot_end, amenities(name)")
        .order("slot_start", { ascending: false });
      if (error) throw error;
      return data as BookingRow[];
    },
  });

  const takenSlotsForDay = useMemo(() => {
    if (!bookings || !selectedAmenity || !date) return new Set<string>();
    const dayKey = format(date, "yyyy-MM-dd");
    const taken = new Set<string>();
    for (const b of bookings) {
      if (b.amenity_id !== selectedAmenity.id) continue;
      const s = new Date(b.slot_start);
      if (format(s, "yyyy-MM-dd") !== dayKey) continue;
      const e = new Date(b.slot_end);
      let cur = new Date(s);
      while (cur < e) {
        taken.add(format(cur, "HH:mm"));
        cur = new Date(cur.getTime() + 60 * 60 * 1000);
      }
    }
    return taken;
  }, [bookings, selectedAmenity, date]);

  const addAmenity = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("amenities").insert({ name, description });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["amenities"] });
      setAddOpen(false);
      setName("");
      setDescription("");
      toast.success("Amenity added");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const removeAmenity = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("amenities").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["amenities"] });
      toast.success("Amenity removed");
    },
  });

  const book = useMutation({
    mutationFn: async () => {
      if (!selectedAmenity || !date || !startSlot || !endSlot) throw new Error("Pick a date and time");
      const start = new Date(`${format(date, "yyyy-MM-dd")}T${startSlot}`);
      const end = new Date(`${format(date, "yyyy-MM-dd")}T${endSlot}`);
      if (end <= start) throw new Error("End time must be after start");
      const { error } = await supabase.from("bookings").insert({
        amenity_id: selectedAmenity.id,
        resident_id: user!.id,
        slot_start: start.toISOString(),
        slot_end: end.toISOString(),
      });
      if (error) throw error;
      return { amenity: selectedAmenity.name, start, end };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      setSelectedAmenity(null);
      setDate(undefined);
      setStartSlot(null);
      setEndSlot(null);
      setConfirmed(res);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const cancelBooking = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("bookings").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      toast.success("Booking cancelled");
    },
  });

  const now = new Date();
  const upcoming = (bookings ?? []).filter((b) => new Date(b.slot_end) >= now);
  const past = (bookings ?? []).filter((b) => new Date(b.slot_end) < now);

  return (
    <div>
      <PageHeader
        title="Amenities"
        description="Book shared spaces like the clubhouse, gym, and parking."
        icon={CalendarClock}
      >
        {isAdmin && (
          <Button variant="hero" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add amenity
          </Button>
        )}
      </PageHeader>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl bg-muted"
              style={{ animationDelay: `${i * 60}ms` }}
            />
          ))}
        </div>
      ) : !amenities || amenities.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No amenities yet"
          description={isAdmin ? "Add clubhouse, gym, parking and more." : "No bookable amenities available."}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {amenities.map((a, i) => {
            const Icon = iconFor(a.name);
            return (
              <Card
                key={a.id}
                className="card-hover animate-fade-up border-border/60 p-5 shadow-soft"
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  {isAdmin && (
                    <Button variant="ghost" size="icon" onClick={() => removeAmenity.mutate(a.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
                <h3 className="mt-3 font-semibold">{a.name}</h3>
                {a.description && (
                  <p className="mt-1 text-sm text-muted-foreground">{a.description}</p>
                )}
                {!isAdmin && (
                  <Button
                    variant="outline"
                    className="mt-4 w-full"
                    onClick={() => {
                      setSelectedAmenity({ id: a.id, name: a.name });
                      setDate(new Date());
                      setStartSlot(null);
                      setEndSlot(null);
                    }}
                  >
                    <CalendarClock className="h-4 w-4" /> Book a slot
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Booking history */}
      {!isAdmin && (
        <div className="mt-10">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">Your bookings</h2>
          </div>

          {(bookings?.length ?? 0) === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No bookings yet"
              description="Your reserved slots will appear here."
            />
          ) : (
            <div className="space-y-6">
              {upcoming.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Upcoming
                  </p>
                  <div className="space-y-2">
                    {upcoming.map((b, i) => (
                      <BookingRowCard
                        key={b.id}
                        booking={b}
                        canCancel={b.resident_id === user?.id}
                        onCancel={() => cancelBooking.mutate(b.id)}
                        cancelling={cancelBooking.isPending}
                        delay={i * 40}
                        upcoming
                      />
                    ))}
                  </div>
                </div>
              )}
              {past.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Past
                  </p>
                  <div className="space-y-2">
                    {past.slice(0, 10).map((b, i) => (
                      <BookingRowCard
                        key={b.id}
                        booking={b}
                        canCancel={false}
                        onCancel={() => {}}
                        cancelling={false}
                        delay={i * 40}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {isAdmin && bookings && bookings.length > 0 && (
        <div className="mt-10">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">All bookings</h2>
          </div>
          <div className="space-y-2">
            {bookings.map((b, i) => (
              <BookingRowCard
                key={b.id}
                booking={b}
                canCancel
                onCancel={() => cancelBooking.mutate(b.id)}
                cancelling={cancelBooking.isPending}
                delay={i * 30}
              />
            ))}
          </div>
        </div>
      )}

      {/* Add amenity dialog (admin) */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add amenity</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Clubhouse" />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Capacity 40, AC hall"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button variant="hero" disabled={!name || addAmenity.isPending} onClick={() => addAmenity.mutate()}>
              {addAmenity.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Booking dialog */}
      <Dialog
        open={!!selectedAmenity}
        onOpenChange={(o) => {
          if (!o) {
            setSelectedAmenity(null);
            setStartSlot(null);
            setEndSlot(null);
          }
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-primary" />
              Book {selectedAmenity?.name}
            </DialogTitle>
            <DialogDescription>Pick a date, then choose your start and end time.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-6 md:grid-cols-[auto_1fr]">
            <div className="rounded-2xl border bg-card p-2 shadow-soft">
              <Calendar
                mode="single"
                selected={date}
                onSelect={(d) => {
                  setDate(d);
                  setStartSlot(null);
                  setEndSlot(null);
                }}
                disabled={(d) => isBefore(d, startOfDay(new Date()))}
                initialFocus
                className={cn("p-2 pointer-events-auto")}
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-medium">
                  {date ? format(date, "EEEE, MMM d") : "Select a date"}
                </p>
                {startSlot && endSlot && (
                  <Badge variant="info" className="gap-1">
                    <Clock className="h-3 w-3" /> {startSlot} – {endSlot}
                  </Badge>
                )}
              </div>

              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {startSlot ? "Pick end time" : "Pick start time"}
              </p>
              <div className="grid max-h-64 grid-cols-4 gap-2 overflow-y-auto pr-1">
                {TIME_SLOTS.map((slot) => {
                  const taken = takenSlotsForDay.has(slot);
                  const isStart = slot === startSlot;
                  const isEnd = slot === endSlot;
                  const inRange =
                    startSlot && endSlot && slot > startSlot && slot < endSlot;
                  const disabled =
                    !date ||
                    taken ||
                    (startSlot && !endSlot && slot <= startSlot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={!!disabled}
                      onClick={() => {
                        if (!startSlot || (startSlot && endSlot)) {
                          setStartSlot(slot);
                          setEndSlot(null);
                        } else if (slot > startSlot) {
                          setEndSlot(slot);
                        }
                      }}
                      className={cn(
                        "rounded-lg border px-2 py-2 text-sm font-medium transition-all",
                        "hover:border-primary hover:bg-primary/5",
                        (isStart || isEnd) && "border-primary bg-primary text-primary-foreground shadow-soft",
                        inRange && "border-primary/40 bg-primary/10 text-primary",
                        taken && "cursor-not-allowed border-dashed bg-muted text-muted-foreground line-through opacity-60",
                        disabled && !taken && "cursor-not-allowed opacity-40",
                      )}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Greyed-out times are already booked.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setSelectedAmenity(null);
                setStartSlot(null);
                setEndSlot(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="hero"
              disabled={!date || !startSlot || !endSlot || book.isPending}
              onClick={() => book.mutate()}
            >
              {book.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Confirm booking
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Success animation modal */}
      <Dialog open={!!confirmed} onOpenChange={(o) => !o && setConfirmed(null)}>
        <DialogContent className="max-w-sm text-center">
          <div className="flex flex-col items-center py-4">
            <div className="relative">
              <div className="absolute inset-0 animate-ping rounded-full bg-emerald-500/30" />
              <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 animate-scale-in">
                <CheckCircle2 className="h-12 w-12 text-emerald-500 animate-fade-in" />
              </div>
            </div>
            <h2 className="mt-5 text-xl font-bold animate-fade-in">Booking confirmed!</h2>
            <p className="mt-1 text-sm text-muted-foreground animate-fade-in">
              {confirmed?.amenity}
            </p>
            {confirmed && (
              <div className="mt-4 w-full rounded-xl border bg-muted/40 p-3 text-sm animate-fade-up">
                <div className="flex items-center justify-center gap-2 font-medium">
                  <CalendarClock className="h-4 w-4 text-primary" />
                  {format(confirmed.start, "EEE, MMM d")}
                </div>
                <div className="mt-1 flex items-center justify-center gap-2 text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  {format(confirmed.start, "HH:mm")} – {format(confirmed.end, "HH:mm")}
                </div>
              </div>
            )}
            <Button variant="hero" className="mt-5 w-full" onClick={() => setConfirmed(null)}>
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BookingRowCard({
  booking,
  canCancel,
  onCancel,
  cancelling,
  delay,
  upcoming,
}: {
  booking: BookingRow;
  canCancel: boolean;
  onCancel: () => void;
  cancelling: boolean;
  delay: number;
  upcoming?: boolean;
}) {
  const Icon = iconFor(booking.amenities?.name ?? "");
  return (
    <Card
      className="card-hover animate-fade-up flex items-center justify-between border-border/60 p-4 shadow-soft"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="font-medium">{booking.amenities?.name ?? "Amenity"}</p>
          <p className="text-xs text-muted-foreground">
            {formatDateTime(booking.slot_start)} –{" "}
            {new Date(booking.slot_end).toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {upcoming && <Badge variant="success">Upcoming</Badge>}
        {canCancel && (
          <Button variant="ghost" size="sm" onClick={onCancel} disabled={cancelling}>
            {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            Cancel
          </Button>
        )}
      </div>
    </Card>
  );
}
