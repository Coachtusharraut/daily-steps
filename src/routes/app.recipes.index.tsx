import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

const searchSchema = z.object({
  category: z.string().optional(),
});

export const Route = createFileRoute("/app/recipes/")({
  head: () => ({ meta: [{ title: "Recipes — Vitals" }] }),
  validateSearch: (s) => searchSchema.parse(s),
  component: RecipesList,
});

const CATEGORIES = [
  { value: "", label: "All" },
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
  { value: "smoothie", label: "Smoothie" },
  { value: "quick", label: "Quick (5-min)" },
];

function RecipesList() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [q, setQ] = useState("");

  const recipes = useQuery({
    queryKey: ["recipes", search.category],
    queryFn: async () => {
      let query = supabase.from("recipes").select("*").eq("is_public", true);
      if (search.category) query = query.eq("category", search.category);
      const { data, error } = await query.order("title");
      if (error) throw error;
      return data;
    },
  });

  const filtered = recipes.data?.filter((r) =>
    r.title.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Recipes</h1>
        <Link to="/app/meals" className="text-sm text-primary hover:underline">My meal plan →</Link>
      </div>

      <div className="relative">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search recipes…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
        {CATEGORIES.map((c) => {
          const active = (search.category ?? "") === c.value;
          return (
            <button
              key={c.value}
              onClick={() => navigate({ search: { category: c.value || undefined } })}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${active ? "bg-secondary text-secondary-foreground border-secondary" : "bg-card border-border hover:border-secondary"}`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {filtered?.map((r) => (
          <Link key={r.id} to="/app/recipes/$id" params={{ id: r.id }}>
            <Card className="p-4 hover:border-secondary transition h-full">
              <div className="text-3xl mb-2">{r.image_emoji}</div>
              <p className="font-medium text-sm leading-tight">{r.title}</p>
              <p className="text-xs text-muted-foreground mt-1 capitalize">{r.category} · {r.prep_min}m · {r.calories} kcal</p>
            </Card>
          </Link>
        ))}
        {filtered?.length === 0 && (
          <p className="col-span-full text-center text-sm text-muted-foreground py-8">No recipes found.</p>
        )}
      </div>
    </div>
  );
}
