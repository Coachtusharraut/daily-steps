import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/queries";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const Route = createFileRoute("/app/settings")({
  head: () => ({ meta: [{ title: "Settings — Vitals" }] }),
  component: ClientSettings,
});

function ClientSettings() {
  const { user } = useAuth();
  const profile = useProfile();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    display_name: "", goal: "", height_cm: "", weight_kg: "", daily_goal: "", stride_cm: "", bio: "",
  });

  useEffect(() => {
    if (profile.data) {
      setForm({
        display_name: profile.data.display_name ?? "",
        goal: profile.data.goal ?? "",
        height_cm: profile.data.height_cm?.toString() ?? "",
        weight_kg: profile.data.weight_kg?.toString() ?? "",
        daily_goal: profile.data.daily_goal?.toString() ?? "10000",
        stride_cm: profile.data.stride_cm?.toString() ?? "75",
        bio: profile.data.bio ?? "",
      });
    }
  }, [profile.data]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").update({
        display_name: form.display_name || null,
        goal: form.goal || null,
        height_cm: form.height_cm ? Number(form.height_cm) : null,
        weight_kg: form.weight_kg ? Number(form.weight_kg) : 70,
        daily_goal: form.daily_goal ? Number(form.daily_goal) : 10000,
        stride_cm: form.stride_cm ? Number(form.stride_cm) : 75,
        bio: form.bio || null,
      }).eq("id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profile updated");
      qc.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <div className="space-y-4 pt-2 max-w-xl">
      <h1 className="text-2xl font-bold">Profile & Settings</h1>
      <Card className="p-4 space-y-3">
        <div>
          <Label>Display name</Label>
          <Input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
        </div>
        <div>
          <Label>Goal (e.g. lose 5kg, build strength)</Label>
          <Input value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Height (cm)</Label>
            <Input type="number" value={form.height_cm} onChange={(e) => setForm({ ...form, height_cm: e.target.value })} />
          </div>
          <div>
            <Label>Weight (kg)</Label>
            <Input type="number" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} />
          </div>
          <div>
            <Label>Daily step goal</Label>
            <Input type="number" value={form.daily_goal} onChange={(e) => setForm({ ...form, daily_goal: e.target.value })} />
          </div>
          <div>
            <Label>Stride length (cm)</Label>
            <Input type="number" value={form.stride_cm} onChange={(e) => setForm({ ...form, stride_cm: e.target.value })} />
          </div>
        </div>
        <div>
          <Label>Bio</Label>
          <Textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        </div>
        <div className="flex gap-2">
          <Button onClick={() => save.mutate()} disabled={save.isPending}>Save changes</Button>
          <Button variant="ghost" onClick={() => navigate({ to: "/app" })}>Back</Button>
        </div>
      </Card>
    </div>
  );
}
