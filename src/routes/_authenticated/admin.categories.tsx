import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { useAllCategories } from "@/components/dashboard/ProductEditor";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { EmptyState } from "@/components/site/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import { slugify } from "@/lib/commerce";
import { errorMessage } from "@/lib/format";
import type { Category } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/admin/categories")({
  component: Categories,
});

const schema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(80),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes").max(80),
  description: z.string().trim().max(500),
});

function Categories() {
  const qc = useQueryClient();
  const { data, isLoading } = useAllCategories();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState({ name: "", slug: "", description: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-categories"] });
    qc.invalidateQueries({ queryKey: ["categories"] });
    qc.invalidateQueries({ queryKey: ["home"] });
  };
  const openForm = (c?: Category) => {
    setEditing(c ?? null);
    setForm({ name: c?.name ?? "", slug: c?.slug ?? "", description: c?.description ?? "" });
    setErrors({});
    setOpen(true);
  };
  const save = async () => {
    const r = schema.safeParse(form);
    if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]))); return; }
    setBusy(true);
    const res = editing ? await supabase.from("categories").update(r.data).eq("id", editing.id) : await supabase.from("categories").insert(r.data);
    setBusy(false);
    if (res.error) { toast.error(res.error.code === "23505" ? "A category with that web address already exists" : res.error.message); return; }
    toast.success(editing ? "Category updated" : "Category created");
    setOpen(false);
    refresh();
  };
  const remove = async (id: string) => {
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success("Category deleted");
    refresh();
  };

  return (
    <div>
      <PageTitle title="Categories" description="Group products so customers can find them." actions={<Button variant="ink" onClick={() => openForm()}><Plus /> Add category</Button>} />
      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-2xl" />
      ) : !data?.length ? (
        <EmptyState icon={FolderTree} title="No categories yet" />
      ) : (
        <div className="surface divide-y">
          {data.map((c) => (
            <div key={c.id} className="flex items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{c.name} <span className="text-xs font-normal text-muted-foreground">/{c.slug}</span></p>
                {c.description && <p className="truncate text-sm text-muted-foreground">{c.description}</p>}
              </div>
              <Button size="icon" variant="ghost" aria-label={`Edit ${c.name}`} onClick={() => openForm(c)}><Pencil /></Button>
              <ConfirmDialog trigger={<Button size="icon" variant="ghost" aria-label={`Delete ${c.name}`}><Trash2 /></Button>} title={`Delete ${c.name}?`} description="Products in this category will stay in the shop without a category." confirmLabel="Delete" onConfirm={() => remove(c.id)} />
            </div>
          ))}
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit category" : "New category"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="c-name">Name</Label>
              <Input id="c-name" value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value, slug: editing ? form.slug : slugify(e.target.value) })} />
              {errors["name"] && <p className="text-xs text-destructive">{errors["name"]}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-slug">Web address</Label>
              <Input id="c-slug" value={form.slug} maxLength={80} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} />
              {errors["slug"] && <p className="text-xs text-destructive">{errors["slug"]}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-desc">Description</Label>
              <Textarea id="c-desc" value={form.description} maxLength={500} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="ink" disabled={busy} onClick={save}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
