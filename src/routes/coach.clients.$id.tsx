import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronLeft, Plus, Dumbbell, Utensils, HeartPulse } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/coach/clients/$id")({
  head: () => ({ meta: [{ title: "Client — Vitals Coach" }] }),
  component: ClientDetail,
});

function ClientDetail() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();

  const [type, setType] = useState<"workout" | "meal_plan" | "lifestyle">("workout");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [workoutId, setWorkoutId] = useState<string>("");
  const [mealPlanId, setMealPlanId] = useState<string>("");
  const [dueDate, setDueDate] = useState("");

  const profile = useQuery({
    queryKey: ["client-profile", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

  const assignments = useQuery({
    queryKey: ["client-assignments", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assignments")
        .select("*, workouts(title), meal_plans(title)")
        .eq("client_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const workoutLogs = useQuery({
    queryKey: ["client-workout-logs", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workout_logs").select("*, workouts(title)").eq("user_id", id)
        .order("date", { ascending: false }).limit(10);
      if (error) throw error;
      return data;
    },
  });

  const weights = useQuery({
    queryKey: ["client-weights", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("weight_logs").select("*").eq("user_id", id)
        .order("date", { ascending: false }).limit(10);
      if (error) throw error;
      return data;
    },
  });

  const workouts = useQuery({
    queryKey: ["all-workouts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workouts").select("id,title,image_emoji").eq("is_public", true).order("title");
      if (error) throw error;
      return data;
    },
  });

  const mealPlans = useQuery({
    queryKey: ["client-meal-plans", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("meal_plans")
        .select("id,title")
        .eq("user_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!title.trim()) throw new Error("Title required");
      const payload: any = {
        coach_id: user!.id, client_id: id, type, title: title.trim(),
        notes: notes || null, due_date: dueDate || null,
      };
      if (type === "workout" && workoutId) payload.workout_id = workoutId;
      if (type === "meal_plan" && mealPlanId) payload.meal_plan_id = mealPlanId;
      const { error } = await supabase.from("assignments").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle(""); setNotes(""); setWorkoutId(""); setMealPlanId(""); setDueDate("");
      toast.success("Assigned!");
      qc.invalidateQueries({ queryKey: ["client-assignments", id] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <div className="space-y-5 pt-2">
      <Link to="/coach" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> All clients
      </Link>

      <Card className="p-5 flex items-center gap-4">
        <Avatar className="h-14 w-14"><AvatarFallback className="text-lg">{profile.data?.display_name?.[0]?.toUpperCase() ?? "?"}</AvatarFallback></Avatar>
        <div>
          <h1 className="text-xl font-bold">{profile.data?.display_name ?? "Client"}</h1>
          <p className="text-sm text-muted-foreground">{profile.data?.goal ?? "No goal set"}</p>
        </div>
      </Card>

      {/* Assign new */}
      <Card className="p-5 space-y-3">
        <h2 className="font-semibold flex items-center gap-2"><Plus className="h-4 w-4 text-primary" /> New assignment</h2>
        <div className="grid grid-cols-3 gap-2">
          {[
            { v: "workout", label: "Workout", Icon: Dumbbell },
            { v: "meal_plan", label: "Meal", Icon: Utensils },
            { v: "lifestyle", label: "Lifestyle", Icon: HeartPulse },
          ].map((t) => (
            <button
              key={t.v}
              onClick={() => setType(t.v as any)}
              className={`p-3 rounded-xl border text-sm flex flex-col items-center gap-1 transition ${type === t.v ? "border-primary bg-primary/5 text-primary" : "border-border"}`}
            >
              <t.Icon className="h-4 w-4" />
              {t.label}
            </button>
          ))}
        </div>

        {type === "workout" && (
          <div>
            <Label>Pick a workout (optional)</Label>
            <Select value={workoutId} onValueChange={setWorkoutId}>
              <SelectTrigger><SelectValue placeholder="Choose…" /></SelectTrigger>
              <SelectContent>
                {workouts.data?.map((w) => (
                  <SelectItem key={w.id} value={w.id}>{w.image_emoji} {w.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {type === "meal_plan" && (
          <div>
            <Label>Pick a client meal plan (optional)</Label>
            <Select
              value={mealPlanId}
              onValueChange={(value) => {
                setMealPlanId(value);
                if (!title.trim()) {
                  const selected = mealPlans.data?.find((p) => p.id === value);
                  if (selected) setTitle(`Follow meal plan: ${selected.title}`);
                }
              }}
            >
              <SelectTrigger><SelectValue placeholder="Choose…" /></SelectTrigger>
              <SelectContent>
                {mealPlans.data?.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div>
          <Label htmlFor="title">Title</Label>
          <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. 30-min yoga every morning" />
        </div>
        <div>
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </div>
        <div>
          <Label htmlFor="due">Due date (optional)</Label>
          <Input id="due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>
        <Button onClick={() => create.mutate()} disabled={create.isPending} className="w-full">Assign</Button>
      </Card>

      {/* Assignments list */}
      <Card className="p-5">
        <h2 className="font-semibold mb-3">Assignments</h2>
        {(assignments.data?.length ?? 0) === 0 ? (
          <p className="text-sm text-muted-foreground">None yet.</p>
        ) : (
          <ul className="space-y-2">
            {assignments.data!.map((a) => (
              <li key={a.id} className="flex justify-between items-center p-3 rounded-xl border">
                <div>
                  <p className="font-medium text-sm">{a.title}</p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {a.type.replace("_", " ")}
                    {a.workouts?.title ? ` · ${a.workouts.title}` : ""}
                    {a.meal_plans?.title ? ` · ${a.meal_plans.title}` : ""}
                    {a.due_date ? ` · ${a.due_date}` : ""}
                  </p>
                </div>
                {a.completed ? <Badge variant="secondary">Done</Badge> : <Badge variant="outline">Pending</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid sm:grid-cols-2 gap-3">
        <Card className="p-5">
          <h2 className="font-semibold mb-3 text-sm">Recent workouts</h2>
          {(workoutLogs.data?.length ?? 0) === 0 ? (
            <p className="text-xs text-muted-foreground">No logs yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {workoutLogs.data!.map((l: any) => (
                <li key={l.id} className="flex justify-between border-b pb-1.5">
                  <span>{l.workouts?.title ?? "Workout"}</span>
                  <span className="text-muted-foreground text-xs">{l.date}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold mb-3 text-sm">Weight log</h2>
          {(weights.data?.length ?? 0) === 0 ? (
            <p className="text-xs text-muted-foreground">No entries yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {weights.data!.map((w) => (
                <li key={w.id} className="flex justify-between border-b pb-1.5">
                  <span>{w.weight_kg} kg</span>
                  <span className="text-muted-foreground text-xs">{w.date}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
