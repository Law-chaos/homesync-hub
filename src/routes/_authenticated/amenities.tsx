import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Plus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader, EmptyState } from "@/components/page-header";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/amenities")({
  component: AmenitiesPage,
});

function AmenitiesPage() {
  const { role, user } = useAuth();
  const isAdmin = role === "admin";
  const qc = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [slot, setSlot] = useState({ date: "", start: "10:00", end: "11:00" });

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
        .select("*, amenities(name)")
        .order("slot_start", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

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
    mutationFn: async (amenityId: string) => {
      const start = new Date(`${slot.date}T${slot.start}`);
      const end = new Date(`${slot.date}T${slot.end}`);
      const { error } = await supabase.from("bookings").insert({
        amenity_id: amenityId,
        resident_id: user!.id,
        slot_start: start.toISOString(),
        slot_end: end.toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      setBookOpen(null);
      toast.success("Booking confirmed");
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

  return (
    <div>
      <PageHeader title="Amenities" description="Book shared spaces like the clubhouse and gym." icon={CalendarClock}>
        {isAdmin && (
          <Button variant="hero" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add amenity
          </Button>
        )}
      </PageHeader>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-muted" style={{ animationDelay: `${i * 60}ms` }} />
          ))}
        </div>
      ) : !amenities || amenities.length === 0 ? (
        <EmptyState icon={CalendarClock} title="No amenities yet" description={isAdmin ? "Add clubhouse, gym, parking and more." : "No bookable amenities available."} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {amenities.map((a, i) => (
            <Card key={a.id} className="card-hover animate-fade-up border-border/60 p-5 shadow-soft" style={{ animationDelay: `${i * 50}ms` }}>
              <div className="flex items-start justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <CalendarClock className="h-5 w-5" />
                </div>
                {isAdmin && (
                  <Button variant="ghost" size="icon" onClick={() => removeAmenity.mutate(a.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </div>
              <h3 className="mt-3 font-semibold">{a.name}</h3>
              {a.description && <p className="mt-1 text-sm text-muted-foreground">{a.description}</p>}
              {!isAdmin && (
                <Button variant="outline" className="mt-4 w-full" onClick={() => { setSlot({ date: "", start: "10:00", end: "11:00" }); setBookOpen(a.id); }}>
                  Book slot
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}

      {bookings && bookings.length > 0 && (
        <div className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">{isAdmin ? "All bookings" : "My bookings"}</h2>
          <div className="space-y-2">
            {bookings.map((b) => (
              <Card key={b.id} className="flex items-center justify-between border-border/60 p-4 shadow-soft">
                <div>
                  <p className="font-medium">{(b.amenities as { name: string } | null)?.name ?? "Amenity"}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(b.slot_start)} – {new Date(b.slot_end).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                {(b.resident_id === user?.id || isAdmin) && (
                  <Button variant="ghost" size="sm" onClick={() => cancelBooking.mutate(b.id)}>Cancel</Button>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add amenity</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Clubhouse" />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Capacity 40, AC hall" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button variant="hero" disabled={!name || addAmenity.isPending} onClick={() => addAmenity.mutate()}>
              {addAmenity.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!bookOpen} onOpenChange={(o) => !o && setBookOpen(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Book a slot</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input type="date" value={slot.date} onChange={(e) => setSlot({ ...slot, date: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Start</Label>
                <Input type="time" value={slot.start} onChange={(e) => setSlot({ ...slot, start: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>End</Label>
                <Input type="time" value={slot.end} onChange={(e) => setSlot({ ...slot, end: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBookOpen(null)}>Cancel</Button>
            <Button variant="hero" disabled={!slot.date || book.isPending} onClick={() => bookOpen && book.mutate(bookOpen)}>
              {book.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Confirm booking
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
