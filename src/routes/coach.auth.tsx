import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/coach/auth")({
  head: () => ({ meta: [{ title: "Coach sign in — Vitals" }] }),
  component: CoachAuthPage,
});

function ensureRoleBg(userId: string, role: "client" | "coach") {
  // Fire-and-forget; ignore duplicate-key conflicts.
  supabase.from("user_roles").upsert(
    { user_id: userId, role },
    { onConflict: "user_id,role", ignoreDuplicates: true }
  ).then(() => {}, () => {});
}

function CoachAuthPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading || !session) return;
    ensureRoleBg(session.user.id, "coach");
    navigate({ to: "/coach" });
  }, [session, loading, navigate]);

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (data.user) ensureRoleBg(data.user.id, "coach");
        if (data.session) navigate({ to: "/coach" });
        else toast.success("Check your email to confirm your account.");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data.user) ensureRoleBg(data.user.id, "coach");
        navigate({ to: "/coach" });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gradient-to-br from-secondary/10 via-background to-primary/10">
      <Card className="w-full max-w-md p-8">
        <Link to="/" className="flex items-center gap-2 mb-6">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-secondary to-accent flex items-center justify-center">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Vitals · Coach</h1>
            <p className="text-xs text-muted-foreground">Coach portal</p>
          </div>
        </Link>

        <h2 className="text-2xl font-semibold mb-1">
          {mode === "signin" ? "Coach sign in" : "Create coach account"}
        </h2>
        <p className="text-sm text-muted-foreground mb-6">
          {mode === "signin" ? "Manage your clients and assignments." : "You'll get a unique invite code for your clients."}
        </p>

        <Button
          onClick={async () => {
            setBusy(true);
            sessionStorage.setItem("vitals_signup_role", "coach");
            const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
            if (result.error) { toast.error("Google sign-in failed"); setBusy(false); }
          }}
          variant="outline" className="w-full mb-4" disabled={busy}
        >
          Continue with Google
        </Button>

        <div className="relative my-4 text-center text-xs text-muted-foreground">
          <span className="bg-card px-2 relative z-10">or</span>
          <div className="absolute inset-0 top-1/2 border-t" />
        </div>

        <form onSubmit={handleEmail} className="space-y-3">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {mode === "signin" ? "Sign in as Coach" : "Create Coach account"}
          </Button>
        </form>

        <p className="text-sm text-center mt-4 text-muted-foreground">
          {mode === "signin" ? "New coach?" : "Already a coach?"}{" "}
          <button type="button" onClick={() => setMode(mode === "signin" ? "signup" : "signin")} className="text-primary font-medium hover:underline">
            {mode === "signin" ? "Sign up" : "Sign in"}
          </button>
        </p>
        <p className="text-xs text-center mt-4 text-muted-foreground">
          Looking for the client app? <Link to="/auth" className="text-primary hover:underline">Client sign in</Link>
        </p>
      </Card>
    </div>
  );
}
