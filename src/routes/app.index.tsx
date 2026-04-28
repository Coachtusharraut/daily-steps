import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dumbbell, ChefHat, Sparkles, Target, ArrowRight, Smile, ShoppingBasket, Users } from "lucide-react";

export const Route = createFileRoute("/app/")({
  head: () => ({ meta: [{ title: "Home — Vitals" }] }),
  component: ClientHome,
});

const MOODS = [
  { mood: "energized", emoji: "⚡", label: "Energized" },
  { mood: "calm", emoji: "🕊️", label: "Calm" },
  { mood: "stressed", emoji: "😣", label: "Stressed" },
  { mood: "tired", emoji: "😴", label: "Tired" },
  { mood: "focused", emoji: "🎯", label: "Focused" },
];

const WORKOUT_OPTIONS = ["Yoga", "Dumbbell", "Leg", "Core", "Pranayama", "Mood-based"];

function ClientHome() {
  const { user } = useAuth();

  const assignments = useQuery({
    queryKey: ["my-assignments", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assignments")
        .select("*, workouts(title, image_emoji), meal_plans(title)")
        .eq("client_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data;
    },
  });

  const featured = useQuery({
    queryKey: ["featured-workouts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workouts")
        .select("*")
        .eq("is_public", true)
        .limit(6);
      if (error) throw error;
      return data;
    },
  });

  const smoothies = useQuery({
    queryKey: ["smoothies"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("recipes")
        .select("id,title,image_emoji,calories,prep_min")
        .eq("category", "smoothie")
        .limit(4);
      if (error) throw error;
      return data;
    },
  });

  const planCounts = (assignments.data ?? []).reduce(
    (acc, item) => {
      if (item.type === "workout") acc.workout += 1;
      else if (item.type === "meal_plan") acc.meal += 1;
      else if (item.type === "lifestyle") acc.lifestyle += 1;
      return acc;
    },
    { workout: 0, meal: 0, lifestyle: 0 },
  );

  return (
    <div className="space-y-6 pt-2">
      <Card className="p-5 bg-gradient-to-br from-primary/10 via-card to-accent/10 border-primary/20">
        <div className="flex items-center gap-2 mb-3">
          <Target className="h-5 w-5 text-primary" />
          <h2 className="font-semibold">From your coach</h2>
        </div>
        {assignments.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (assignments.data?.length ?? 0) === 0 ? (
          <div>
            <p className="text-sm text-muted-foreground mb-3">No assignments yet. Connect with a coach to get personalized plans.</p>
            <Button asChild size="sm"><Link to="/app/coach">Connect with a coach</Link></Button>
          </div>
        ) : (
          <div className="space-y-2">
            {assignments.data!.map((a) => (
              <div key={a.id} className="flex items-center justify-between bg-card rounded-xl p-3 border">
                <div>
                  <p className="font-medium text-sm">{a.title}</p>
                  <p className="text-xs text-muted-foreground capitalize">{a.type.replace("_", " ")}{a.due_date ? ` · due ${a.due_date}` : ""}</p>
                </div>
                {a.completed ? <Badge variant="secondary">Done</Badge> : <Badge>New</Badge>}
              </div>
            ))}
          </div>
        )}
      </Card>

      <section className="grid sm:grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-xs uppercase text-muted-foreground font-semibold mb-1">Coach connect</p>
          <p className="text-sm mb-3">Link with your coach and get workout, meal, and lifestyle assignments.</p>
          <Button asChild variant="outline" size="sm"><Link to="/app/coach"><Users className="h-4 w-4 mr-1" />Open coach panel</Link></Button>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-muted-foreground font-semibold mb-1">Custom meal plan</p>
          <p className="text-sm mb-3">Build meals for your week and tweak breakfast/lunch/dinner by day.</p>
          <Button asChild variant="outline" size="sm"><Link to="/app/meals"><ChefHat className="h-4 w-4 mr-1" />Customize meals</Link></Button>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-muted-foreground font-semibold mb-1">Auto grocery</p>
          <p className="text-sm mb-3">Generate your full grocery list from selected recipes in one tap.</p>
          <Button asChild variant="outline" size="sm"><Link to="/app/grocery"><ShoppingBasket className="h-4 w-4 mr-1" />Open grocery list</Link></Button>
        </Card>
      </section>

      <section className="grid sm:grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-xs uppercase text-muted-foreground font-semibold mb-1">Workout plan</p>
          <p className="text-2xl font-bold">{planCounts.workout}</p>
          <Button asChild variant="ghost" size="sm" className="px-0">
            <Link to="/app/workouts">Open workouts</Link>
          </Button>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-muted-foreground font-semibold mb-1">Meal plan tasks</p>
          <p className="text-2xl font-bold">{planCounts.meal}</p>
          <Button asChild variant="ghost" size="sm" className="px-0">
            <Link to="/app/meals">Open meals</Link>
          </Button>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-muted-foreground font-semibold mb-1">Lifestyle tasks</p>
          <p className="text-2xl font-bold">{planCounts.lifestyle}</p>
          <Button asChild variant="ghost" size="sm" className="px-0">
            <Link to="/app/progress">Track progress</Link>
          </Button>
        </Card>
      </section>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold flex items-center gap-2"><Smile className="h-4 w-4" /> How do you feel?</h2>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {MOODS.map((m) => (
            <Link
              key={m.mood}
              to="/app/workouts"
              search={{ mood: m.mood }}
              className="flex-shrink-0 px-4 py-3 rounded-2xl border bg-card hover:border-primary transition flex flex-col items-center gap-1 min-w-20"
            >
              <span className="text-2xl">{m.emoji}</span>
              <span className="text-xs font-medium">{m.label}</span>
            </Link>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {WORKOUT_OPTIONS.map((option) => (
            <Badge key={option} variant="outline">{option}</Badge>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <Link to="/app/workouts" className="rounded-2xl p-5 bg-gradient-to-br from-primary to-orange-400 text-white">
          <Dumbbell className="h-6 w-6 mb-2" />
          <p className="font-semibold">Workouts</p>
          <p className="text-xs opacity-90">Yoga, strength & more</p>
        </Link>
        <Link to="/app/recipes" className="rounded-2xl p-5 bg-gradient-to-br from-secondary to-emerald-400 text-white">
          <ChefHat className="h-6 w-6 mb-2" />
          <p className="font-semibold">Recipes</p>
          <p className="text-xs opacity-90">Meals & smoothies</p>
        </Link>
      </section>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Popular workouts</h2>
          <Link to="/app/workouts" className="text-xs text-primary inline-flex items-center gap-1">See all <ArrowRight className="h-3 w-3" /></Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {featured.data?.map((w) => (
            <Link key={w.id} to="/app/workouts/$id" params={{ id: w.id }}>
              <Card className="p-4 hover:border-primary transition h-full">
                <div className="text-3xl mb-2">{w.image_emoji}</div>
                <p className="font-medium text-sm leading-tight">{w.title}</p>
                <p className="text-xs text-muted-foreground mt-1 capitalize">{w.category} · {w.duration_min} min</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold flex items-center gap-2"><Sparkles className="h-4 w-4" /> Quick smoothies</h2>
          <Link to="/app/recipes" search={{ category: "smoothie" }} className="text-xs text-primary inline-flex items-center gap-1">More <ArrowRight className="h-3 w-3" /></Link>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {smoothies.data?.map((r) => (
            <Card key={r.id} className="p-4 flex-shrink-0 w-44">
              <div className="text-3xl mb-2">{r.image_emoji}</div>
              <p className="font-medium text-sm leading-tight">{r.title}</p>
              <p className="text-xs text-muted-foreground mt-1">{r.calories} kcal · {r.prep_min} min</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
