import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, CheckCircle2, Clock } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/workouts/$id")({
  head: () => ({ meta: [{ title: "Workout — Vitals" }] }),
  component: WorkoutDetail,
});

function WorkoutDetail() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();

  const w = useQuery({
    queryKey: ["workout", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workouts").select("*, exercises(*)").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

  const log = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("workout_logs").insert({
        user_id: user!.id, workout_id: id, duration_min: w.data?.duration_min ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Workout logged!");
      qc.invalidateQueries({ queryKey: ["workout-logs"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  if (w.isLoading) return <p className="pt-6 text-muted-foreground">Loading…</p>;
  if (!w.data) return <p className="pt-6">Not found</p>;

  const exercises = (w.data.exercises ?? []).sort((a: any, b: any) => a.position - b.position);

  return (
    <div className="space-y-5 pt-2">
      <Link to="/app/workouts" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> Back
      </Link>

      <Card className="p-6 bg-gradient-to-br from-primary/10 via-card to-accent/10">
        <div className="text-5xl mb-3">{w.data.image_emoji}</div>
        <h1 className="text-2xl font-bold">{w.data.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{w.data.description}</p>
        <div className="flex flex-wrap gap-2 mt-3">
          <Badge variant="secondary" className="capitalize">{w.data.category}</Badge>
          <Badge variant="outline" className="capitalize">{w.data.difficulty}</Badge>
          <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />{w.data.duration_min} min</Badge>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold mb-3">Exercises</h2>
        {exercises.length === 0 ? (
          <p className="text-sm text-muted-foreground">No exercises listed.</p>
        ) : (
          <ol className="space-y-2">
            {exercises.map((e: any, i: number) => (
              <li key={e.id} className="flex items-start gap-3 p-3 rounded-xl bg-muted/40">
                <div className="h-7 w-7 rounded-full bg-primary/15 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0">{i + 1}</div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm">{e.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {e.sets ? `${e.sets} sets` : ""}{e.reps ? ` · ${e.reps} reps` : ""}{e.duration_sec ? ` · ${e.duration_sec}s` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Button className="w-full" size="lg" onClick={() => log.mutate()} disabled={log.isPending}>
        <CheckCircle2 className="h-4 w-4 mr-2" /> Mark complete
      </Button>
    </div>
  );
}
