import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { UserCheck, Link2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/coach")({
  head: () => ({ meta: [{ title: "My coach — Vitals" }] }),
  component: CoachConnect,
});

function CoachConnect() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [code, setCode] = useState("");

  const link = useQuery({
    queryKey: ["my-coach", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("coach_clients")
        .select("*, profiles!coach_clients_coach_id_fkey(display_name, specialty, bio)")
        .eq("client_id", user!.id)
        .maybeSingle();
      if (error && error.code !== "PGRST116") throw error;
      return data;
    },
  });

  const connect = useMutation({
    mutationFn: async () => {
      const trimmed = code.trim().toUpperCase();
      if (!trimmed) throw new Error("Enter a code");
      // Look up coach by invite code
      const { data: coach, error: cErr } = await supabase
        .from("profiles").select("id").eq("invite_code", trimmed).maybeSingle();
      if (cErr) throw cErr;
      if (!coach) throw new Error("No coach found with that code");
      const { error } = await supabase.from("coach_clients").insert({
        coach_id: coach.id, client_id: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => { setCode(""); toast.success("Connected!"); qc.invalidateQueries({ queryKey: ["my-coach"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const disconnect = useMutation({
    mutationFn: async () => {
      if (!link.data) return;
      const { error } = await supabase.from("coach_clients").delete().eq("id", link.data.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Disconnected"); qc.invalidateQueries({ queryKey: ["my-coach"] }); },
  });

  return (
    <div className="space-y-4 pt-2">
      <h1 className="text-2xl font-bold">My coach</h1>

      {link.data ? (
        <Card className="p-6">
          <div className="flex items-center gap-4 mb-4">
            <Avatar className="h-14 w-14">
              <AvatarFallback className="bg-secondary text-secondary-foreground text-lg">
                {(link.data as any).profiles?.display_name?.[0]?.toUpperCase() ?? "C"}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-semibold">{(link.data as any).profiles?.display_name ?? "Your coach"}</p>
              {(link.data as any).profiles?.specialty && (
                <p className="text-sm text-muted-foreground">{(link.data as any).profiles.specialty}</p>
              )}
              <div className="flex items-center gap-1 text-xs text-secondary mt-1">
                <UserCheck className="h-3 w-3" /> Connected
              </div>
            </div>
          </div>
          {(link.data as any).profiles?.bio && (
            <p className="text-sm text-muted-foreground mb-4">{(link.data as any).profiles.bio}</p>
          )}
          <Button variant="outline" onClick={() => disconnect.mutate()} disabled={disconnect.isPending}>
            Disconnect
          </Button>
        </Card>
      ) : (
        <Card className="p-6 space-y-3">
          <div className="text-center mb-2">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
              <Link2 className="h-6 w-6 text-primary" />
            </div>
            <h2 className="font-semibold">Connect with your coach</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Ask your coach for their 6-character invite code.
            </p>
          </div>
          <Input
            placeholder="ABC123"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={6}
            className="text-center font-mono text-lg tracking-widest"
          />
          <Button onClick={() => connect.mutate()} disabled={connect.isPending || !code} className="w-full">
            Connect
          </Button>
        </Card>
      )}
    </div>
  );
}
