import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { useRole, useProfile } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Home, Dumbbell, ChefHat, ShoppingBasket, TrendingUp, LogOut, Activity, UserCircle, Settings } from "lucide-react";

export const Route = createFileRoute("/app")({
  component: AppShell,
});

const NAV: { to: string; label: string; icon: typeof Home; exact?: boolean }[] = [
  { to: "/app", label: "Home", icon: Home, exact: true },
  { to: "/app/workouts", label: "Workouts", icon: Dumbbell },
  { to: "/app/recipes", label: "Recipes", icon: ChefHat },
  { to: "/app/grocery", label: "Grocery", icon: ShoppingBasket },
  { to: "/app/progress", label: "Progress", icon: TrendingUp },
];

function AppShell() {
  const { user, loading } = useAuth();
  const { role, loading: roleLoading } = useRole();
  const profile = useProfile();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (loading || roleLoading) return;
    if (!user) navigate({ to: "/auth" });
    else if (role === "coach") navigate({ to: "/coach" });
  }, [user, role, loading, roleLoading, navigate]);

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  };

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-accent/5 pb-24">
      <header className="max-w-3xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
        <Link to="/app" className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-primary via-secondary to-accent flex items-center justify-center">
            <Activity className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground leading-none">Hi,</p>
            <p className="font-semibold leading-tight">{profile.data?.display_name ?? "there"}</p>
          </div>
        </Link>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/app/coach"><UserCircle className="h-5 w-5" /></Link>
          </Button>
          <Button variant="ghost" size="icon" asChild>
            <Link to="/app/settings"><Settings className="h-5 w-5" /></Link>
          </Button>
          <Button variant="ghost" size="icon" onClick={signOut}>
            <LogOut className="h-5 w-5" />
          </Button>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 sm:px-6">
        <Outlet />
      </main>

      {/* bottom nav */}
      <nav className="fixed bottom-0 inset-x-0 border-t bg-card/95 backdrop-blur z-30">
        <div className="max-w-3xl mx-auto grid grid-cols-5">
          {NAV.map((n) => {
            const active = n.exact ? location.pathname === n.to : location.pathname.startsWith(n.to);
            return (
              <Link key={n.to} to={n.to as string} className={`flex flex-col items-center gap-1 py-3 text-xs ${active ? "text-primary" : "text-muted-foreground"}`}>
                <n.icon className="h-5 w-5" />
                {n.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
