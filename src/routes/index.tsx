import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { StepRing } from "@/components/StepRing";
import { Footprints, Flame, MapPin, LogOut, Settings, Plus, Minus } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Cell, Tooltip } from "recharts";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  component: Index,
});

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function lastNDates(n: number) {
  const arr: string[] = [];
  const d = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d);
    x.setDate(d.getDate() - i);
    arr.push(x.toISOString().slice(0, 10));
  }
  return arr;
}

function Index() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [input, setInput] = useState("");

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  const profileQ = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", user!.id).single();
      if (error) throw error;
      return data;
    },
  });

  const weekQ = useQuery({
    queryKey: ["week", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const dates = lastNDates(7);
      const { data, error } = await supabase
        .from("step_entries")
        .select("date,steps")
        .eq("user_id", user!.id)
        .gte("date", dates[0])
        .lte("date", dates[6]);
      if (error) throw error;
      return dates.map((d) => ({
        date: d,
        steps: data?.find((r) => r.date === d)?.steps ?? 0,
      }));
    },
  });

  const setSteps = useMutation({
    mutationFn: async (steps: number) => {
      const { error } = await supabase
        .from("step_entries")
        .upsert({ user_id: user!.id, date: todayStr(), steps }, { onConflict: "user_id,date" });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["week", user?.id] });
      setInput("");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to save"),
  });

  const today = weekQ.data?.[6]?.steps ?? 0;
  const goal = profileQ.data?.daily_goal ?? 10000;
  const stride = Number(profileQ.data?.stride_cm ?? 75);
  const weight = Number(profileQ.data?.weight_kg ?? 70);

  const distanceKm = useMemo(() => (today * stride) / 100 / 1000, [today, stride]);
  const calories = useMemo(() => (today * 0.04 * (weight / 70)), [today, weight]);

  const addQuick = (n: number) => setSteps.mutate(Math.max(0, today + n));
  const setExact = () => {
    const n = parseInt(input, 10);
    if (isNaN(n) || n < 0) return toast.error("Enter a valid number");
    setSteps.mutate(n);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }

  const weekData = weekQ.data ?? [];
  const maxBar = Math.max(goal, ...weekData.map((d) => d.steps), 1);

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-accent/5">
      <header className="px-4 sm:px-6 py-4 flex items-center justify-between max-w-3xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl bg-primary flex items-center justify-center">
            <Footprints className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="font-bold leading-tight">Stride</h1>
            <p className="text-xs text-muted-foreground">
              Hi, {profileQ.data?.display_name ?? "there"}
            </p>
          </div>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/settings"><Settings className="h-5 w-5" /></Link>
          </Button>
          <Button variant="ghost" size="icon" onClick={signOut}>
            <LogOut className="h-5 w-5" />
          </Button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 pb-12 space-y-6">
        <Card className="p-6 sm:p-8 flex flex-col items-center">
          <p className="text-sm text-muted-foreground mb-4">Today</p>
          <StepRing steps={today} goal={goal} />

          <div className="flex flex-wrap items-center justify-center gap-2 mt-6 w-full">
            <Button size="sm" variant="outline" onClick={() => addQuick(-500)} disabled={setSteps.isPending}>
              <Minus className="h-4 w-4" /> 500
            </Button>
            <Button size="sm" variant="outline" onClick={() => addQuick(500)} disabled={setSteps.isPending}>
              <Plus className="h-4 w-4" /> 500
            </Button>
            <Button size="sm" variant="outline" onClick={() => addQuick(1000)} disabled={setSteps.isPending}>
              <Plus className="h-4 w-4" /> 1k
            </Button>
            <Button size="sm" variant="outline" onClick={() => addQuick(2500)} disabled={setSteps.isPending}>
              <Plus className="h-4 w-4" /> 2.5k
            </Button>
          </div>

          <div className="flex gap-2 mt-3 w-full max-w-xs">
            <Input
              type="number"
              placeholder="Set total"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <Button onClick={setExact} disabled={setSteps.isPending || !input}>Set</Button>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
              <Flame className="h-4 w-4 text-primary" /> Calories
            </div>
            <div className="text-2xl font-bold tabular-nums">{Math.round(calories)}</div>
            <div className="text-xs text-muted-foreground">kcal burned</div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
              <MapPin className="h-4 w-4 text-accent" /> Distance
            </div>
            <div className="text-2xl font-bold tabular-nums">{distanceKm.toFixed(2)}</div>
            <div className="text-xs text-muted-foreground">km traveled</div>
          </Card>
        </div>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Last 7 days</h2>
            <span className="text-xs text-muted-foreground">
              avg {Math.round(weekData.reduce((s, d) => s + d.steps, 0) / Math.max(weekData.length, 1)).toLocaleString()}
            </span>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <XAxis
                  dataKey="date"
                  tickFormatter={(d) => new Date(d).toLocaleDateString(undefined, { weekday: "short" })}
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: "oklch(0.96 0.01 240)" }}
                  contentStyle={{ borderRadius: 8, border: "1px solid oklch(0.9 0.01 240)" }}
                  labelFormatter={(d) => new Date(d).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
                  formatter={(v: number) => [v.toLocaleString(), "Steps"]}
                />
                <Bar dataKey="steps" radius={[8, 8, 0, 0]} maxBarSize={42}>
                  {weekData.map((d, i) => (
                    <Cell
                      key={i}
                      fill={
                        d.steps >= goal
                          ? "oklch(0.65 0.16 155)"
                          : d.steps >= goal * 0.6
                          ? "oklch(0.70 0.19 45)"
                          : "oklch(0.60 0.18 245)"
                      }
                      opacity={d.steps / maxBar > 0 ? 1 : 0.25}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </main>
    </div>
  );
}
