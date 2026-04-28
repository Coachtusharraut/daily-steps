import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Utensils, Pencil } from "lucide-react";

export const Route = createFileRoute("/coach/recipes/")({
  head: () => ({ meta: [{ title: "Recipes library — Vitals Coach" }] }),
  component: CoachRecipes,
});

function CoachRecipes() {
  const { user } = useAuth();
  const mine = useQuery({
    queryKey: ["coach-recipes", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("recipes").select("*").eq("created_by", user!.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const all = useQuery({
    queryKey: ["all-public-recipes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("recipes").select("*").eq("is_public", true).order("title");
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="space-y-5 pt-2">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold flex items-center gap-2"><Utensils className="h-5 w-5" /> Recipes</h1>
        <Button asChild size="sm"><Link to="/coach/recipes/$id" params={{ id: "new" }}><Plus className="h-4 w-4 mr-1" /> New</Link></Button>
      </div>

      <section>
        <h2 className="text-sm font-semibold text-muted-foreground mb-2">Your recipes</h2>
        {mine.isLoading ? <p className="text-sm">Loading…</p> : (mine.data?.length ?? 0) === 0 ? (
          <Card className="p-6 text-sm text-center text-muted-foreground">No recipes yet.</Card>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {mine.data!.map((r) => (
              <Link key={r.id} to="/coach/recipes/$id" params={{ id: r.id }}>
                <Card className="p-4 hover:border-primary transition flex items-center gap-3">
                  <div className="text-2xl">{r.image_emoji}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{r.title}</p>
                    <p className="text-xs text-muted-foreground">{r.category} · {r.prep_min}min</p>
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
          {all.data?.filter(r => r.created_by !== user?.id).map((r) => (
            <Card key={r.id} className="p-4 flex items-center gap-3 opacity-80">
              <div className="text-2xl">{r.image_emoji}</div>
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{r.title}</p>
                <p className="text-xs text-muted-foreground">{r.category}</p>
              </div>
              <Badge variant="outline" className="text-xs">seed</Badge>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
