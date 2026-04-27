import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

const searchSchema = z.object({
  category: z.string().optional(),
  mood: z.string().optional(),
});

export const Route = createFileRoute("/app/workouts/")({
  head: () => ({ meta: [{ title: "Workouts — Vitals" }] }),
  validateSearch: (s) => searchSchema.parse(s),
  component: WorkoutsList,
});

const CATEGORIES = [
  { value: "", label: "All" },
  { value: "yoga", label: "Yoga" },
  { value: "dumbbell", label: "Dumbbell" },
  { value: "core", label: "Core" },
  { value: "leg", label: "Leg" },
  { value: "cardio", label: "Cardio" },
  { value: "pranayama", label: "Pranayama" },
  { value: "full_body", label: "Full Body" },
  { value: "mood", label: "Mood" },
];

function WorkoutsList() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [q, setQ] = useState("");

  const workouts = useQuery({
    queryKey: ["workouts", search.category, search.mood],
    queryFn: async () => {
      let query = supabase.from("workouts").select("*").eq("is_public", true);
      if (search.category) query = query.eq("category", search.category);
      if (search.mood) query = query.eq("mood", search.mood);
      const { data, error } = await query.order("title");
      if (error) throw error;
      return data;
    },
  });

  const filtered = workouts.data?.filter((w) =>
    w.title.toLowerCase().includes(q.toLowerCase()) ||
    w.description?.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="space-y-4 pt-2">
      <h1 className="text-2xl font-bold">Workouts</h1>

      <div className="relative">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search workouts…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
        {CATEGORIES.map((c) => {
          const active = (search.category ?? "") === c.value;
          return (
            <button
              key={c.value}
              onClick={() => navigate({ search: { category: c.value || undefined, mood: undefined } })}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${active ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border hover:border-primary"}`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {search.mood && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Mood:</span>
          <Badge variant="secondary" className="capitalize">{search.mood}</Badge>
          <button onClick={() => navigate({ search: { mood: undefined, category: search.category } })} className="text-xs text-primary hover:underline">clear</button>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {filtered?.map((w) => (
          <Link key={w.id} to="/app/workouts/$id" params={{ id: w.id }}>
            <Card className="p-4 hover:border-primary transition h-full">
              <div className="text-3xl mb-2">{w.image_emoji}</div>
              <p className="font-medium text-sm leading-tight">{w.title}</p>
              <p className="text-xs text-muted-foreground mt-1 capitalize">{w.category} · {w.duration_min} min</p>
              <Badge variant="outline" className="mt-2 text-[10px] capitalize">{w.difficulty}</Badge>
            </Card>
          </Link>
        ))}
        {filtered?.length === 0 && (
          <p className="col-span-full text-center text-sm text-muted-foreground py-8">No workouts found.</p>
        )}
      </div>
    </div>
  );
}
