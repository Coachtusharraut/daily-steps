import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { useRole, useProfile } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LogOut, ShieldCheck, Copy, Settings } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/coach")({
  component: CoachShell,
});

function CoachShell() {
  const { user, loading } = useAuth();
  const { role, loading: roleLoading } = useRole();
  const profile = useProfile();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading || roleLoading) return;
    if (!user) navigate({ to: "/coach/auth" });
    else if (role === "client") navigate({ to: "/app" });
  }, [user, role, loading, roleLoading, navigate]);

  const signOut = async () => { await supabase.auth.signOut(); navigate({ to: "/" }); };

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;

  const code = profile.data?.invite_code;

  return (
    <div className="min-h-screen bg-gradient-to-br from-secondary/5 via-background to-accent/5">
      <header className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
        <Link to="/coach" className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-secondary to-accent flex items-center justify-center">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="font-semibold leading-tight">Coach Dashboard</p>
            <p className="text-xs text-muted-foreground leading-none">{profile.data?.display_name ?? "Coach"}</p>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          {code && (
            <Badge
              variant="outline"
              className="font-mono cursor-pointer hover:bg-muted"
              onClick={() => { navigator.clipboard.writeText(code); toast.success("Code copied"); }}
            >
              <Copy className="h-3 w-3 mr-1" /> {code}
            </Badge>
          )}
          <Button variant="ghost" size="icon" asChild>
            <Link to="/coach/settings"><Settings className="h-5 w-5" /></Link>
          </Button>
          <Button variant="ghost" size="icon" onClick={signOut}><LogOut className="h-5 w-5" /></Button>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pb-12">
        <nav className="flex gap-2 mb-4 text-sm border-b">
          <Link to="/coach" className="px-3 py-2 hover:text-primary [&.active]:text-primary [&.active]:border-b-2 [&.active]:border-primary" activeOptions={{ exact: true }}>Clients</Link>
          <Link to="/coach/workouts" className="px-3 py-2 hover:text-primary [&.active]:text-primary [&.active]:border-b-2 [&.active]:border-primary">Workouts</Link>
          <Link to="/coach/recipes" className="px-3 py-2 hover:text-primary [&.active]:text-primary [&.active]:border-b-2 [&.active]:border-primary">Recipes</Link>
        </nav>
        <Outlet />
      </main>
    </div>
  );
}
