import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, ShoppingBasket } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/meals")({
  head: () => ({ meta: [{ title: "Meal plan — Vitals" }] }),
  component: Meals,
});

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SLOTS = ["breakfast", "lunch", "dinner", "snack"];

function Meals() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [planName, setPlanName] = useState("This week");
  const [creating, setCreating] = useState(false);
  const [addRecipe, setAddRecipe] = useState<string>("");
  const [addDay, setAddDay] = useState(1);
  const [addSlot, setAddSlot] = useState("breakfast");

  const plansQ = useQuery({
    queryKey: ["my-plans", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("meal_plans").select("*, meal_plan_items(*, recipes(id,title,image_emoji))")
        .eq("user_id", user!.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const recipesQ = useQuery({
    queryKey: ["recipes-all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("recipes").select("id,title,image_emoji").eq("is_public", true).order("title");
      if (error) throw error;
      return data;
    },
  });

  const createPlan = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("meal_plans").insert({ user_id: user!.id, title: planName });
      if (error) throw error;
    },
    onSuccess: () => { setCreating(false); setPlanName("This week"); qc.invalidateQueries({ queryKey: ["my-plans"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const plan = plansQ.data?.[0];

  const addItem = useMutation({
    mutationFn: async () => {
      if (!plan || !addRecipe) return;
      const { error } = await supabase.from("meal_plan_items").insert({
        meal_plan_id: plan.id, recipe_id: addRecipe, day_of_week: addDay, meal_slot: addSlot, servings: 1,
      });
      if (error) throw error;
    },
    onSuccess: () => { setAddRecipe(""); qc.invalidateQueries({ queryKey: ["my-plans"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const removeItem = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("meal_plan_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-plans"] }),
  });

  const generateGrocery = useMutation({
    mutationFn: async () => {
      if (!plan) return;
      const recipeIds = (plan.meal_plan_items ?? []).map((i: any) => i.recipe_id);
      if (!recipeIds.length) throw new Error("Add some meals first");
      const { data: ings, error } = await supabase
        .from("recipe_ingredients").select("*").in("recipe_id", recipeIds);
      if (error) throw error;

      // aggregate by name+unit
      const map = new Map<string, { name: string; quantity: number; unit: string; category: string }>();
      for (const i of ings ?? []) {
        const key = `${i.name.toLowerCase()}|${i.unit ?? ""}`;
        const existing = map.get(key);
        if (existing) existing.quantity += Number(i.quantity ?? 0);
        else map.set(key, {
          name: i.name, quantity: Number(i.quantity ?? 0),
          unit: i.unit ?? "", category: i.category ?? "other",
        });
      }
      const rows = Array.from(map.values()).map((r) => ({
        user_id: user!.id, name: r.name,
        quantity: r.quantity || null, unit: r.unit || null,
        category: r.category,
      }));
      const { error: insErr } = await supabase.from("grocery_items").insert(rows);
      if (insErr) throw insErr;
    },
    onSuccess: () => toast.success("Grocery list generated! 🛒"),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <div className="space-y-4 pt-2">
      <h1 className="text-2xl font-bold">Meal plan</h1>

      {!plan && !creating && (
        <Card className="p-6 text-center">
          <p className="text-sm text-muted-foreground mb-4">No meal plan yet. Create one to start customizing meals.</p>
          <Button onClick={() => setCreating(true)}>Create my meal plan</Button>
        </Card>
      )}

      {creating && (
        <Card className="p-4 space-y-3">
          <Input placeholder="Plan name (e.g. This week)" value={planName} onChange={(e) => setPlanName(e.target.value)} />
          <div className="flex gap-2">
            <Button onClick={() => createPlan.mutate()} disabled={createPlan.isPending}>Create</Button>
            <Button variant="ghost" onClick={() => setCreating(false)}>Cancel</Button>
          </div>
        </Card>
      )}

      {plan && (
        <>
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">Add meal to {plan.title}</h3>
              <Button size="sm" variant="secondary" onClick={() => generateGrocery.mutate()} disabled={generateGrocery.isPending}>
                <ShoppingBasket className="h-4 w-4 mr-1" /> Generate grocery
              </Button>
            </div>
            <Select value={addRecipe} onValueChange={setAddRecipe}>
              <SelectTrigger><SelectValue placeholder="Pick a recipe" /></SelectTrigger>
              <SelectContent>
                {recipesQ.data?.map((r) => (
                  <SelectItem key={r.id} value={r.id}>{r.image_emoji} {r.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="grid grid-cols-2 gap-2">
              <Select value={String(addDay)} onValueChange={(v) => setAddDay(parseInt(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DAYS.map((d, i) => <SelectItem key={d} value={String(i + 1)}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={addSlot} onValueChange={setAddSlot}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SLOTS.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={() => addItem.mutate()} disabled={!addRecipe || addItem.isPending} className="w-full">
              <Plus className="h-4 w-4 mr-1" /> Add to plan
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              Tip: Open any <Link to="/app/recipes" className="text-primary hover:underline">recipe</Link> to add ingredients directly.
            </p>
          </Card>

          <Card className="p-4">
            <h2 className="font-semibold mb-3">Weekly schedule</h2>
            <div className="space-y-2">
              {DAYS.map((d, idx) => {
                const items = (plan.meal_plan_items ?? []).filter((i: any) => i.day_of_week === idx + 1);
                return (
                  <div key={d} className="border rounded-xl p-3">
                    <p className="text-xs font-semibold text-muted-foreground mb-2">{d}</p>
                    {items.length === 0 ? (
                      <p className="text-xs text-muted-foreground italic">No meals</p>
                    ) : (
                      <ul className="space-y-1">
                        {items.map((i: any) => (
                          <li key={i.id} className="flex items-center justify-between text-sm">
                            <span>
                              <span className="text-base mr-2">{i.recipes?.image_emoji}</span>
                              {i.recipes?.title}
                              <Badge variant="outline" className="ml-2 text-[10px] capitalize">{i.meal_slot}</Badge>
                            </span>
                            <button onClick={() => removeItem.mutate(i.id)} className="text-muted-foreground hover:text-destructive">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
