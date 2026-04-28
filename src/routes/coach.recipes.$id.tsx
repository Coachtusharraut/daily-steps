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

export const Route = createFileRoute("/coach/recipes/$id")({
  head: () => ({ meta: [{ title: "Edit recipe — Vitals Coach" }] }),
  component: EditRecipe,
});

const CATEGORIES = ["breakfast", "lunch", "dinner", "snack", "smoothie", "quick"];
const ING_CATS = ["produce", "protein", "dairy", "grains", "pantry", "spices", "other"];

function EditRecipe() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: "", category: "breakfast", description: "", prep_min: 10,
    servings: 1, calories: 0, instructions: "", image_emoji: "🥗",
  });
  const [ings, setIngs] = useState<Array<{ name: string; quantity?: number | null; unit?: string; category?: string }>>([]);

  const data = useQuery({
    queryKey: ["coach-recipe", id],
    enabled: !isNew,
    queryFn: async () => {
      const { data, error } = await supabase.from("recipes").select("*, recipe_ingredients(*)").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (data.data) {
      setForm({
        title: data.data.title, category: data.data.category, description: data.data.description ?? "",
        prep_min: data.data.prep_min ?? 10, servings: data.data.servings ?? 1, calories: data.data.calories ?? 0,
        instructions: data.data.instructions ?? "", image_emoji: data.data.image_emoji ?? "🥗",
      });
      setIngs((data.data.recipe_ingredients ?? []).map((g: any) => ({
        name: g.name, quantity: g.quantity, unit: g.unit ?? "", category: g.category ?? "other",
      })));
    }
  }, [data.data]);

  const save = useMutation({
    mutationFn: async () => {
      if (!form.title.trim()) throw new Error("Title required");
      let recipeId = id;
      if (isNew) {
        const { data: ins, error } = await supabase.from("recipes").insert({
          ...form, calories: form.calories || null, created_by: user!.id, is_public: true,
        }).select("id").single();
        if (error) throw error;
        recipeId = ins.id;
      } else {
        const { error } = await supabase.from("recipes").update({
          ...form, calories: form.calories || null,
        }).eq("id", id);
        if (error) throw error;
      }
      await supabase.from("recipe_ingredients").delete().eq("recipe_id", recipeId);
      const rows = ings.filter(i => i.name.trim()).map(i => ({
        recipe_id: recipeId, name: i.name, quantity: i.quantity || null, unit: i.unit || null, category: i.category || "other",
      }));
      if (rows.length) {
        const { error } = await supabase.from("recipe_ingredients").insert(rows);
        if (error) throw error;
      }
      return recipeId;
    },
    onSuccess: (rid) => {
      toast.success("Saved");
      qc.invalidateQueries({ queryKey: ["coach-recipes"] });
      qc.invalidateQueries({ queryKey: ["coach-recipe", rid] });
      if (isNew) navigate({ to: "/coach/recipes/$id", params: { id: rid! } });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("recipes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Deleted"); navigate({ to: "/coach/recipes" }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <div className="space-y-4 pt-2 max-w-2xl">
      <Link to="/coach/recipes" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> Recipes
      </Link>
      <h1 className="text-2xl font-bold">{isNew ? "New recipe" : "Edit recipe"}</h1>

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
        <div className="grid grid-cols-4 gap-3">
          <div>
            <Label>Category</Label>
            <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Prep min</Label><Input type="number" value={form.prep_min} onChange={(e) => setForm({ ...form, prep_min: Number(e.target.value) })} /></div>
          <div><Label>Servings</Label><Input type="number" value={form.servings} onChange={(e) => setForm({ ...form, servings: Number(e.target.value) })} /></div>
          <div><Label>Calories</Label><Input type="number" value={form.calories} onChange={(e) => setForm({ ...form, calories: Number(e.target.value) })} /></div>
        </div>
        <div><Label>Description</Label><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        <div><Label>Instructions</Label><Textarea rows={4} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} /></div>
      </Card>

      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Ingredients</h2>
          <Button size="sm" variant="outline" onClick={() => setIngs([...ings, { name: "", quantity: null, unit: "", category: "other" }])}>
            <Plus className="h-4 w-4 mr-1" /> Add
          </Button>
        </div>
        {ings.length === 0 && <p className="text-sm text-muted-foreground">No ingredients yet.</p>}
        {ings.map((g, i) => (
          <div key={i} className="border rounded-xl p-3 grid grid-cols-[1fr_70px_70px_120px_40px] gap-2 items-end">
            <div><Label className="text-xs">Name</Label><Input value={g.name} onChange={(e) => { const n = [...ings]; n[i].name = e.target.value; setIngs(n); }} /></div>
            <div><Label className="text-xs">Qty</Label><Input type="number" value={g.quantity ?? ""} onChange={(e) => { const n = [...ings]; n[i].quantity = e.target.value ? Number(e.target.value) : null; setIngs(n); }} /></div>
            <div><Label className="text-xs">Unit</Label><Input value={g.unit ?? ""} onChange={(e) => { const n = [...ings]; n[i].unit = e.target.value; setIngs(n); }} /></div>
            <div>
              <Label className="text-xs">Category</Label>
              <Select value={g.category ?? "other"} onValueChange={(v) => { const n = [...ings]; n[i].category = v; setIngs(n); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{ING_CATS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setIngs(ings.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
          </div>
        ))}
      </Card>

      <div className="flex gap-2">
        <Button onClick={() => save.mutate()} disabled={save.isPending}><Save className="h-4 w-4 mr-1" /> Save</Button>
        {!isNew && data.data?.created_by === user?.id && (
          <Button variant="destructive" onClick={() => { if (confirm("Delete this recipe?")) del.mutate(); }}>Delete</Button>
        )}
      </div>
    </div>
  );
}
