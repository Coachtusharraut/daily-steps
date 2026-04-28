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

export const Route = createFileRoute("/coach/settings")({
  head: () => ({ meta: [{ title: "Coach settings — Vitals" }] }),
  component: CoachSettings,
});

function CoachSettings() {
  const { user } = useAuth();
  const profile = useProfile();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [form, setForm] = useState({ display_name: "", specialty: "", bio: "" });

  useEffect(() => {
    if (profile.data) {
      setForm({
        display_name: profile.data.display_name ?? "",
        specialty: profile.data.specialty ?? "",
        bio: profile.data.bio ?? "",
      });
    }
  }, [profile.data]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").update({
        display_name: form.display_name || null,
        specialty: form.specialty || null,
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
      <h1 className="text-2xl font-bold">Coach profile</h1>
      <Card className="p-4 space-y-3">
        <div>
          <Label>Display name</Label>
          <Input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
        </div>
        <div>
          <Label>Specialty (e.g. Strength, Yoga, Nutrition)</Label>
          <Input value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} />
        </div>
        <div>
          <Label>Bio</Label>
          <Textarea rows={4} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        </div>
        <div className="flex gap-2">
          <Button onClick={() => save.mutate()} disabled={save.isPending}>Save changes</Button>
          <Button variant="ghost" onClick={() => navigate({ to: "/coach" })}>Back</Button>
        </div>
      </Card>
    </div>
  );
}
