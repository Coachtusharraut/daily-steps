import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { useRole } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Activity, Apple, Users, ChefHat, Dumbbell, Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  const { user, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useRole();
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading || roleLoading) return;
    if (!user) return;
    if (role === "coach") navigate({ to: "/coach" });
    else if (role === "client") navigate({ to: "/app" });
  }, [user, role, authLoading, roleLoading, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-accent/10">
      <header className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-primary via-secondary to-accent flex items-center justify-center">
            <Activity className="h-5 w-5 text-white" />
          </div>
          <span className="font-bold text-lg">Vitals</span>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="ghost"><Link to="/coach/auth">Coach</Link></Button>
          <Button asChild><Link to="/auth">Sign in</Link></Button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 pt-12 pb-24">
        <section className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium mb-6">
            <Sparkles className="h-3.5 w-3.5" /> Your health, fully coached
          </div>
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight">
            Workouts, meals, and a coach —{" "}
            <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
              all in one place
            </span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground">
            Browse yoga, strength, pranayama and mood-based workouts. Build meal plans that
            generate your grocery list automatically. Get assignments from your coach and track your progress.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 justify-center">
            <Button asChild size="lg"><Link to="/auth">Get started as a Client</Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/coach/auth">I'm a Coach</Link></Button>
          </div>
        </section>

        <section className="mt-20 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Dumbbell, title: "Workouts", desc: "Yoga, dumbbell, core, leg, cardio, pranayama and mood-based.", color: "from-primary to-orange-400" },
            { icon: ChefHat, title: "Recipes", desc: "Healthy meals, quick options, and smoothies.", color: "from-secondary to-emerald-400" },
            { icon: Apple, title: "Auto Grocery", desc: "Pick recipes — your shopping list builds itself.", color: "from-accent to-blue-400" },
            { icon: Users, title: "Coach + Client", desc: "Coaches assign plans. Clients track progress.", color: "from-pink-400 to-primary" },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border bg-card p-5">
              <div className={`h-10 w-10 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center mb-3`}>
                <f.icon className="h-5 w-5 text-white" />
              </div>
              <h3 className="font-semibold mb-1">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
