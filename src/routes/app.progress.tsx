import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Bar, BarChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TrendingUp, Dumbbell, Scale } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/progress")({
  head: () => ({ meta: [{ title: "Progress — Vitals" }] }),
  component: Progress,
});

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

function Progress() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [w, setW] = useState("");

  const workouts = useQuery({
    queryKey: ["workout-logs", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const dates = lastNDates(14);
      const { data, error } = await supabase
        .from("workout_logs").select("date,duration_min")
        .eq("user_id", user!.id)
        .gte("date", dates[0]);
      if (error) throw error;
      return dates.map((d) => ({
        date: d,
        count: data?.filter((x) => x.date === d).length ?? 0,
      }));
    },
  });

  const weights = useQuery({
    queryKey: ["weight-logs", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("weight_logs").select("date,weight_kg")
        .eq("user_id", user!.id)
        .order("date", { ascending: true })
        .limit(30);
      if (error) throw error;
      return data;
    },
  });

  const logWeight = useMutation({
    mutationFn: async () => {
      const n = parseFloat(w);
      if (isNaN(n) || n <= 0) throw new Error("Enter a valid weight");
      const { error } = await supabase.from("weight_logs").insert({
        user_id: user!.id, weight_kg: n, date: new Date().toISOString().slice(0, 10),
      });
      if (error) throw error;
    },
    onSuccess: () => { setW(""); qc.invalidateQueries({ queryKey: ["weight-logs"] }); toast.success("Logged"); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const totalWorkouts = workouts.data?.reduce((s, d) => s + d.count, 0) ?? 0;

  return (
    <div className="space-y-4 pt-2">
      <h1 className="text-2xl font-bold">Progress</h1>

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
            <Dumbbell className="h-3.5 w-3.5" /> Workouts (14d)
          </div>
          <div className="text-2xl font-bold">{totalWorkouts}</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
            <Scale className="h-3.5 w-3.5" /> Latest weight
          </div>
          <div className="text-2xl font-bold">
            {weights.data?.length ? `${weights.data[weights.data.length - 1].weight_kg} kg` : "—"}
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="font-semibold mb-3 flex items-center gap-2"><TrendingUp className="h-4 w-4 text-primary" /> Workouts last 14 days</h2>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={workouts.data ?? []} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <XAxis dataKey="date" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(d) => new Date(d).getDate().toString()} />
              <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 8 }} />
              <Bar dataKey="count" fill="oklch(0.70 0.19 45)" radius={[6, 6, 0, 0]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold mb-3 flex items-center gap-2"><Scale className="h-4 w-4 text-secondary" /> Weight</h2>
        <div className="flex gap-2 mb-4">
          <Input type="number" placeholder="kg" step="0.1" value={w} onChange={(e) => setW(e.target.value)} />
          <Button onClick={() => logWeight.mutate()} disabled={logWeight.isPending || !w}>Log</Button>
        </div>
        {(weights.data?.length ?? 0) > 1 ? (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weights.data ?? []} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <XAxis dataKey="date" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} domain={["dataMin - 2", "dataMax + 2"]} />
                <Tooltip contentStyle={{ borderRadius: 8 }} />
                <Line type="monotone" dataKey="weight_kg" stroke="oklch(0.65 0.16 155)" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-4">Log a few entries to see your trend.</p>
        )}
      </Card>
    </div>
  );
}
