import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronLeft, Plus, Trash2, Save } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/coach/workouts/$id")({
  head: () => ({ meta: [{ title: "Edit workout — Vitals Coach" }] }),
  component: EditWorkout,
});

const CATEGORIES = ["strength", "yoga", "pranayama", "core", "legs", "cardio", "mobility", "mood"];
const DIFFICULTIES = ["beginner", "intermediate", "advanced"];

function EditWorkout() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: "", category: "strength", description: "", duration_min: 20,
    difficulty: "beginner", mood: "", image_emoji: "💪",
  });
  const [exercises, setExercises] = useState<Array<{ id?: string; name: string; sets?: number | null; reps?: string; duration_sec?: number | null; notes?: string; position: number }>>([]);

  const data = useQuery({
    queryKey: ["coach-workout", id],
    enabled: !isNew,
    queryFn: async () => {
      const { data, error } = await supabase.from("workouts").select("*, exercises(*)").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (data.data) {
      setForm({
        title: data.data.title, category: data.data.category, description: data.data.description ?? "",
        duration_min: data.data.duration_min, difficulty: data.data.difficulty,
        mood: data.data.mood ?? "", image_emoji: data.data.image_emoji ?? "💪",
      });
      setExercises((data.data.exercises ?? []).sort((a: any, b: any) => a.position - b.position).map((e: any) => ({
        id: e.id, name: e.name, sets: e.sets, reps: e.reps ?? "", duration_sec: e.duration_sec, notes: e.notes ?? "", position: e.position,
      })));
    }
  }, [data.data]);

  const save = useMutation({
    mutationFn: async () => {
      if (!form.title.trim()) throw new Error("Title required");
      let workoutId = id;
      if (isNew) {
        const { data: ins, error } = await supabase.from("workouts").insert({
          ...form, mood: form.mood || null, created_by: user!.id, is_public: true,
        }).select("id").single();
        if (error) throw error;
        workoutId = ins.id;
      } else {
        const { error } = await supabase.from("workouts").update({
          ...form, mood: form.mood || null,
        }).eq("id", id);
        if (error) throw error;
      }
      // Replace exercises
      await supabase.from("exercises").delete().eq("workout_id", workoutId);
      if (exercises.length) {
        const rows = exercises.map((e, i) => ({
          workout_id: workoutId, name: e.name, sets: e.sets || null, reps: e.reps || null,
          duration_sec: e.duration_sec || null, notes: e.notes || null, position: i,
        })).filter(r => r.name.trim());
        if (rows.length) {
          const { error } = await supabase.from("exercises").insert(rows);
          if (error) throw error;
        }
      }
      return workoutId;
    },
    onSuccess: (wid) => {
      toast.success("Saved");
      qc.invalidateQueries({ queryKey: ["coach-workouts"] });
      qc.invalidateQueries({ queryKey: ["coach-workout", wid] });
      if (isNew) navigate({ to: "/coach/workouts/$id", params: { id: wid! } });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("workouts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Deleted"); navigate({ to: "/coach/workouts" }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <div className="space-y-4 pt-2 max-w-2xl">
      <Link to="/coach/workouts" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> Workouts
      </Link>
      <h1 className="text-2xl font-bold">{isNew ? "New workout" : "Edit workout"}</h1>

      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-[80px_1fr] gap-3">
          <div>
            <Label>Emoji</Label>
            <Input value={form.image_emoji} onChange={(e) => setForm({ ...form, image_emoji: e.target.value })} />
          </div>
          <div>
            <Label>Title</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label>Category</Label>
            <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Difficulty</Label>
            <Select value={form.difficulty} onValueChange={(v) => setForm({ ...form, difficulty: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{DIFFICULTIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Minutes</Label>
            <Input type="number" value={form.duration_min} onChange={(e) => setForm({ ...form, duration_min: Number(e.target.value) })} />
          </div>
        </div>
        <div>
          <Label>Mood (optional: energetic, calm, focused…)</Label>
          <Input value={form.mood} onChange={(e) => setForm({ ...form, mood: e.target.value })} />
        </div>
        <div>
          <Label>Description</Label>
          <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
      </Card>

      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Exercises</h2>
          <Button size="sm" variant="outline" onClick={() => setExercises([...exercises, { name: "", position: exercises.length }])}>
            <Plus className="h-4 w-4 mr-1" /> Add
          </Button>
        </div>
        {exercises.length === 0 && <p className="text-sm text-muted-foreground">No exercises yet.</p>}
        {exercises.map((e, i) => (
          <div key={i} className="border rounded-xl p-3 space-y-2">
            <div className="flex gap-2">
              <Input placeholder="Name" value={e.name} onChange={(ev) => { const n = [...exercises]; n[i].name = ev.target.value; setExercises(n); }} />
              <Button variant="ghost" size="icon" onClick={() => setExercises(exercises.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Input placeholder="Sets" type="number" value={e.sets ?? ""} onChange={(ev) => { const n = [...exercises]; n[i].sets = ev.target.value ? Number(ev.target.value) : null; setExercises(n); }} />
              <Input placeholder="Reps (e.g. 10-12)" value={e.reps ?? ""} onChange={(ev) => { const n = [...exercises]; n[i].reps = ev.target.value; setExercises(n); }} />
              <Input placeholder="Duration sec" type="number" value={e.duration_sec ?? ""} onChange={(ev) => { const n = [...exercises]; n[i].duration_sec = ev.target.value ? Number(ev.target.value) : null; setExercises(n); }} />
            </div>
            <Input placeholder="Notes" value={e.notes ?? ""} onChange={(ev) => { const n = [...exercises]; n[i].notes = ev.target.value; setExercises(n); }} />
          </div>
        ))}
      </Card>

      <div className="flex gap-2">
        <Button onClick={() => save.mutate()} disabled={save.isPending}><Save className="h-4 w-4 mr-1" /> Save</Button>
        {!isNew && data.data?.created_by === user?.id && (
          <Button variant="destructive" onClick={() => { if (confirm("Delete this workout?")) del.mutate(); }}>Delete</Button>
        )}
      </div>
    </div>
  );
}
