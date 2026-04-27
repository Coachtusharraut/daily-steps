import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Trash2, Plus } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/grocery")({
  head: () => ({ meta: [{ title: "Grocery — Vitals" }] }),
  component: Grocery,
});

const CAT_ORDER = ["produce", "protein", "dairy", "grains", "pantry", "other"];
const CAT_LABEL: Record<string, string> = {
  produce: "🥬 Produce",
  protein: "🥩 Protein",
  dairy: "🥛 Dairy",
  grains: "🌾 Grains",
  pantry: "🥫 Pantry",
  other: "📦 Other",
};

function Grocery() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState("");

  const items = useQuery({
    queryKey: ["grocery", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("grocery_items").select("*").eq("user_id", user!.id).order("created_at");
      if (error) throw error;
      return data;
    },
  });

  const addItem = useMutation({
    mutationFn: async () => {
      if (!name.trim()) return;
      const { error } = await supabase.from("grocery_items").insert({
        user_id: user!.id, name: name.trim(), category: "other",
      });
      if (error) throw error;
    },
    onSuccess: () => { setName(""); qc.invalidateQueries({ queryKey: ["grocery"] }); },
  });

  const toggle = useMutation({
    mutationFn: async ({ id, checked }: { id: string; checked: boolean }) => {
      const { error } = await supabase.from("grocery_items").update({ checked }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["grocery"] }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("grocery_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["grocery"] }),
  });

  const clearChecked = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("grocery_items").delete().eq("user_id", user!.id).eq("checked", true);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["grocery"] }); toast.success("Cleared"); },
  });

  const grouped: Record<string, any[]> = {};
  for (const it of items.data ?? []) {
    const c = it.category ?? "other";
    if (!grouped[c]) grouped[c] = [];
    grouped[c].push(it);
  }

  const total = items.data?.length ?? 0;
  const done = items.data?.filter((i) => i.checked).length ?? 0;

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Grocery list</h1>
        {done > 0 && <Button variant="ghost" size="sm" onClick={() => clearChecked.mutate()}>Clear checked ({done})</Button>}
      </div>

      <Card className="p-3 flex gap-2">
        <Input placeholder="Add item…" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addItem.mutate()} />
        <Button onClick={() => addItem.mutate()} disabled={addItem.isPending || !name.trim()}>
          <Plus className="h-4 w-4" />
        </Button>
      </Card>

      {total === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          Your grocery list is empty. Add recipes to your meal plan or open a recipe and tap "Add to grocery list".
        </Card>
      ) : (
        <div className="space-y-4">
          {CAT_ORDER.filter((c) => grouped[c]?.length).map((c) => (
            <Card key={c} className="p-4">
              <h3 className="text-xs font-semibold text-muted-foreground mb-2">{CAT_LABEL[c]}</h3>
              <ul className="space-y-1">
                {grouped[c].map((i) => (
                  <li key={i.id} className="flex items-center gap-3 py-1.5">
                    <Checkbox checked={i.checked} onCheckedChange={(v) => toggle.mutate({ id: i.id, checked: !!v })} />
                    <div className={`flex-1 text-sm ${i.checked ? "line-through text-muted-foreground" : ""}`}>
                      {i.name}
                      {i.quantity && <span className="text-muted-foreground"> · {i.quantity} {i.unit}</span>}
                    </div>
                    <button onClick={() => remove.mutate(i.id)} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
