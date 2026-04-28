import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Dumbbell, Pencil } from "lucide-react";

export const Route = createFileRoute("/coach/workouts/")({
  head: () => ({ meta: [{ title: "Workouts library — Vitals Coach" }] }),
  component: CoachWorkouts,
});

function CoachWorkouts() {
  const { user } = useAuth();
  const mine = useQuery({
    queryKey: ["coach-workouts", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workouts").select("*").eq("created_by", user!.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const all = useQuery({
    queryKey: ["all-public-workouts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workouts").select("*").eq("is_public", true).order("title");
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="space-y-5 pt-2">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold flex items-center gap-2"><Dumbbell className="h-5 w-5" /> Workouts</h1>
        <Button asChild size="sm"><Link to="/coach/workouts/$id" params={{ id: "new" }}><Plus className="h-4 w-4 mr-1" /> New</Link></Button>
      </div>

      <section>
        <h2 className="text-sm font-semibold text-muted-foreground mb-2">Your workouts</h2>
        {mine.isLoading ? <p className="text-sm">Loading…</p> : (mine.data?.length ?? 0) === 0 ? (
          <Card className="p-6 text-sm text-center text-muted-foreground">You haven't created any yet.</Card>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {mine.data!.map((w) => (
              <Link key={w.id} to="/coach/workouts/$id" params={{ id: w.id }}>
                <Card className="p-4 hover:border-primary transition flex items-center gap-3">
                  <div className="text-2xl">{w.image_emoji}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{w.title}</p>
                    <p className="text-xs text-muted-foreground">{w.category} · {w.duration_min}min</p>
                  </div>
                  <Pencil className="h-4 w-4 text-muted-foreground" />
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold text-muted-foreground mb-2">Library (read-only)</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {all.data?.filter(w => w.created_by !== user?.id).map((w) => (
            <Card key={w.id} className="p-4 flex items-center gap-3 opacity-80">
              <div className="text-2xl">{w.image_emoji}</div>
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{w.title}</p>
                <p className="text-xs text-muted-foreground">{w.category}</p>
              </div>
              <Badge variant="outline" className="text-xs">seed</Badge>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
