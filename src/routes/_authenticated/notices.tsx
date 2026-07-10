import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Plus, Pin, Trash2, Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/notices")({
  component: NoticesPage,
});

function NoticesPage() {
  const { role, user } = useAuth();
  const isAdmin = role === "admin";
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState("normal");
  const [pinned, setPinned] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["notices"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notices")
        .select("*")
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("notices")
        .insert({ title, content, priority: priority as never, pinned, created_by: user!.id });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notices"] });
      setOpen(false);
      setTitle("");
      setContent("");
      setPriority("normal");
      setPinned(false);
      toast.success("Notice posted");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const togglePin = useMutation({
    mutationFn: async ({ id, value }: { id: string; value: boolean }) => {
      const { error } = await supabase.from("notices").update({ pinned: value }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notices"] }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notices").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notices"] });
      toast.success("Notice removed");
    },
  });

  return (
    <div>
      <PageHeader title="Notice Board" description="Announcements from your society management." icon={Megaphone}>
        {isAdmin && (
          <Button variant="hero" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Post notice
          </Button>
        )}
      </PageHeader>

      {isLoading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" style={{ animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyState icon={Megaphone} title="No notices yet" description="Announcements will appear here." />
      ) : (
        <div className="space-y-4">
          {data.map((n, i) => (
            <Card
              key={n.id}
              className="card-hover animate-fade-up border-border/60 p-5 shadow-soft"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    {n.pinned ? <Pin className="h-5 w-5" /> : <Megaphone className="h-5 w-5" />}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{n.title}</h3>
                      {n.pinned && <Badge variant="info">Pinned</Badge>}
                      {n.priority === "high" && (
                        <Badge variant="destructive" className="gap-1">
                          <AlertTriangle className="h-3 w-3" /> Urgent
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted-foreground">{n.content}</p>
                    <p className="mt-2 text-xs text-muted-foreground">{formatDateTime(n.created_at)}</p>
                  </div>
                </div>
                {isAdmin && (
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => togglePin.mutate({ id: n.id, value: !n.pinned })}
                    >
                      <Pin className={`h-4 w-4 ${n.pinned ? "text-primary" : ""}`} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => remove.mutate(n.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Post a notice</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Water supply maintenance" />
            </div>
            <div className="space-y-1.5">
              <Label>Content</Label>
              <Textarea value={content} onChange={(e) => setContent(e.target.value)} rows={4} placeholder="Details…" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="high">High / Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button
                  type="button"
                  variant={pinned ? "default" : "outline"}
                  className="w-full"
                  onClick={() => setPinned(!pinned)}
                >
                  <Pin className="h-4 w-4" /> {pinned ? "Pinned" : "Pin to top"}
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="hero" disabled={!title || !content || create.isPending} onClick={() => create.mutate()}>
              {create.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Post
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
