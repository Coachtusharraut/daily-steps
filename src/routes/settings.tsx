import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Settings — Stride" }] }),
  component: Settings,
});

function Settings() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [goal, setGoal] = useState(10000);
  const [stride, setStride] = useState(75);
  const [weight, setWeight] = useState(70);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  const q = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", user!.id).single();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (q.data) {
      setName(q.data.display_name ?? "");
      setGoal(q.data.daily_goal);
      setStride(Number(q.data.stride_cm));
      setWeight(Number(q.data.weight_kg));
    }
  }, [q.data]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: name, daily_goal: goal, stride_cm: stride, weight_kg: weight })
      .eq("id", user!.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Saved");
    navigate({ to: "/" });
  };

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-accent/5">
      <header className="max-w-2xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-2">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/"><ChevronLeft className="h-5 w-5" /></Link>
        </Button>
        <h1 className="font-bold">Settings</h1>
      </header>
      <main className="max-w-2xl mx-auto px-4 sm:px-6 pb-12">
        <Card className="p-6">
          <form onSubmit={save} className="space-y-4">
            <div>
              <Label htmlFor="name">Display name</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="goal">Daily step goal</Label>
              <Input id="goal" type="number" min={1000} step={500} value={goal} onChange={(e) => setGoal(parseInt(e.target.value) || 0)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="stride">Stride (cm)</Label>
                <Input id="stride" type="number" min={30} max={150} value={stride} onChange={(e) => setStride(parseFloat(e.target.value) || 0)} />
              </div>
              <div>
                <Label htmlFor="weight">Weight (kg)</Label>
                <Input id="weight" type="number" min={20} max={300} value={weight} onChange={(e) => setWeight(parseFloat(e.target.value) || 0)} />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={busy}>Save</Button>
          </form>
        </Card>
      </main>
    </div>
  );
}
