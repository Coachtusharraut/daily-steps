import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, Clock, Flame, Plus } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/recipes/$id")({
  head: () => ({ meta: [{ title: "Recipe — Vitals" }] }),
  component: RecipeDetail,
});

function RecipeDetail() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();

  const r = useQuery({
    queryKey: ["recipe", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("recipes").select("*, recipe_ingredients(*)").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

  const addToGrocery = useMutation({
    mutationFn: async () => {
      const ings = (r.data?.recipe_ingredients ?? []) as any[];
      const rows = ings.map((i) => ({
        user_id: user!.id, name: i.name, quantity: i.quantity, unit: i.unit, category: i.category,
      }));
      if (!rows.length) return;
      const { error } = await supabase.from("grocery_items").insert(rows);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Added to grocery list");
      qc.invalidateQueries({ queryKey: ["grocery"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  if (r.isLoading) return <p className="pt-6 text-muted-foreground">Loading…</p>;
  if (!r.data) return <p className="pt-6">Not found</p>;

  const ingredients = (r.data.recipe_ingredients ?? []) as any[];

  return (
    <div className="space-y-5 pt-2">
      <Link to="/app/recipes" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> Back
      </Link>

      <Card className="p-6 bg-gradient-to-br from-secondary/10 via-card to-primary/10">
        <div className="text-5xl mb-3">{r.data.image_emoji}</div>
        <h1 className="text-2xl font-bold">{r.data.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{r.data.description}</p>
        <div className="flex flex-wrap gap-2 mt-3">
          <Badge variant="secondary" className="capitalize">{r.data.category}</Badge>
          <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />{r.data.prep_min} min</Badge>
          <Badge variant="outline"><Flame className="h-3 w-3 mr-1" />{r.data.calories} kcal</Badge>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold mb-3">Ingredients</h2>
        <ul className="space-y-2">
          {ingredients.map((i) => (
            <li key={i.id} className="flex justify-between text-sm py-1.5 border-b last:border-0">
              <span>{i.name}</span>
              <span className="text-muted-foreground tabular-nums">{i.quantity} {i.unit}</span>
            </li>
          ))}
        </ul>
        <Button onClick={() => addToGrocery.mutate()} disabled={addToGrocery.isPending} className="w-full mt-4" variant="secondary">
          <Plus className="h-4 w-4 mr-1" /> Add to grocery list
        </Button>
      </Card>

      {r.data.instructions && (
        <Card className="p-5">
          <h2 className="font-semibold mb-2">Instructions</h2>
          <p className="text-sm whitespace-pre-line text-muted-foreground">{r.data.instructions}</p>
        </Card>
      )}
    </div>
  );
}
