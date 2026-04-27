import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/queries";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Users, ChevronRight, Sparkles } from "lucide-react";

export const Route = createFileRoute("/coach/")({
  head: () => ({ meta: [{ title: "Clients — Vitals Coach" }] }),
  component: CoachHome,
});

function CoachHome() {
  const { user } = useAuth();
  const profile = useProfile();

  const clients = useQuery({
    queryKey: ["coach-clients", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("coach_clients")
        .select("*, profiles!coach_clients_client_id_fkey(id, display_name, goal)")
        .eq("coach_id", user!.id)
        .eq("status", "active")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="space-y-5 pt-2">
      <Card className="p-5 bg-gradient-to-br from-secondary/10 via-card to-accent/10 border-secondary/20">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="h-4 w-4 text-secondary" />
          <p className="text-xs font-semibold text-secondary uppercase tracking-wider">Your invite code</p>
        </div>
        <p className="font-mono text-3xl font-bold tracking-widest">{profile.data?.invite_code ?? "..."}</p>
        <p className="text-xs text-muted-foreground mt-2">Share this code with clients so they can connect to you in the Vitals app.</p>
      </Card>

      <div className="flex items-center justify-between">
        <h2 className="font-semibold flex items-center gap-2"><Users className="h-4 w-4" /> Clients</h2>
        <span className="text-xs text-muted-foreground">{clients.data?.length ?? 0} connected</span>
      </div>

      {clients.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (clients.data?.length ?? 0) === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          No clients yet. Share your invite code above.
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {clients.data!.map((c: any) => (
            <Link key={c.id} to="/coach/clients/$id" params={{ id: c.client_id }}>
              <Card className="p-4 hover:border-primary transition flex items-center gap-3">
                <Avatar><AvatarFallback>{c.profiles?.display_name?.[0]?.toUpperCase() ?? "?"}</AvatarFallback></Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{c.profiles?.display_name ?? "Client"}</p>
                  <p className="text-xs text-muted-foreground truncate">{c.profiles?.goal ?? "No goal set"}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
