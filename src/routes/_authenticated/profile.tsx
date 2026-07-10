import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { User, Loader2, Save, Home } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const { user, profile, role, refresh } = useAuth();
  const qc = useQueryClient();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    setFullName(profile?.full_name ?? "");
    setPhone(profile?.phone ?? "");
  }, [profile]);

  const { data: residence } = useQuery({
    queryKey: ["my-residence", profile?.residence_id],
    enabled: !!profile?.residence_id,
    queryFn: async () => {
      const { data } = await supabase.from("residences").select("*").eq("id", profile!.residence_id!).maybeSingle();
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").update({ full_name: fullName, phone }).eq("id", user!.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await refresh();
      qc.invalidateQueries();
      toast.success("Profile updated");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <div className="max-w-3xl">
      <PageHeader title="My Profile" description="Manage your personal details." icon={User} />

      <Card className="animate-fade-up border-border/60 p-6 shadow-soft">
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16 border">
            <AvatarFallback className="bg-primary/10 text-xl font-semibold text-primary">
              {(profile?.full_name ?? profile?.email ?? "U")[0].toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="text-lg font-semibold">{profile?.full_name || "Unnamed"}</p>
            <p className="text-sm text-muted-foreground">{profile?.email}</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold uppercase text-primary">{role}</span>
              {profile && <StatusBadge kind="approval" status={profile.approval_status} />}
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Full name</Label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input value={profile?.email ?? ""} disabled />
          </div>
        </div>

        <div className="mt-6">
          <Button variant="hero" disabled={save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
          </Button>
        </div>
      </Card>

      {residence && (
        <Card className="mt-6 animate-fade-up border-border/60 p-6 shadow-soft" style={{ animationDelay: "80ms" }}>
          <div className="flex items-center gap-2">
            <Home className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Your Residence</h3>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 text-sm">
            <div><span className="text-muted-foreground">Unit:</span> {residence.block} · {residence.unit_number}</div>
            <div><span className="text-muted-foreground">Floor:</span> {residence.floor}</div>
            <div className="capitalize"><span className="text-muted-foreground">Type:</span> {residence.type}</div>
            <div><span className="text-muted-foreground">Area:</span> {residence.area_sqft ? `${residence.area_sqft} sqft` : "—"}</div>
          </div>
        </Card>
      )}
    </div>
  );
}
