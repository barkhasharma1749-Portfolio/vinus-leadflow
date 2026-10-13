import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MoreVertical, Plus, Eye, Pencil, Users, Trash2 } from "lucide-react";
import {
  deleteProject,
  fetchMyRoles,
  fetchProfiles,
  fetchProjectsWithTeam,
  projectLinkCounts,
  saveProject,
  setProjectAssignees,
  type ProjectInsert,
  type ProjectWithTeam,
} from "@/lib/crm/api";
import { PROJECT_STATUSES, PROPERTY_TYPES, formatBudget, labelFor } from "@/lib/crm/constants";
import { StatusBadge } from "@/components/crm/status-badge";
import { PageHeader } from "@/components/crm/app-shell";
import { Picker } from "@/components/crm/lead-form-dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/projects")({
  head: () => ({
    meta: [
      { title: "Projects — Vinus Consulting CRM" },
      { name: "description", content: "Project inventory with pricing, possession and RERA details." },
      { property: "og:title", content: "Projects — Vinus Consulting CRM" },
      { property: "og:description", content: "Project inventory with pricing, possession and RERA details." },
    ],
  }),
  component: ProjectsPage,
});

const FORM_STATUSES = ["upcoming", "under_construction", "ready_to_move", "completed", "active", "sold_out", "inactive"];
const ALL = "__all";

function ProjectsPage() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ["projects", "team"], queryFn: fetchProjectsWithTeam });
  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: fetchProfiles });
  const { data: roles = [] } = useQuery({ queryKey: ["my-roles"], queryFn: fetchMyRoles });
  const canEdit = roles.some((r) => ["admin", "director", "sales_manager", "marketing"].includes(r));
  const canAssign = roles.some((r) => ["admin", "director", "sales_manager"].includes(r));
  const nameOf = (id: string) => profiles.find((p) => p.id === id)?.full_name ?? "—";

  const [q, setQ] = useState("");
  const [type, setType] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [member, setMember] = useState(ALL);
  const [editing, setEditing] = useState<ProjectWithTeam | null | undefined>(undefined);
  const [viewing, setViewing] = useState<ProjectWithTeam | null>(null);
  const [assigning, setAssigning] = useState<ProjectWithTeam | null>(null);
  const [deleting, setDeleting] = useState<ProjectWithTeam | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["projects"] });
  };

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.filter((p) => {
      if (t && ![p.name, p.developer, p.location, p.city, p.state, p.sector].some((v) => v?.toLowerCase().includes(t))) return false;
      if (type !== ALL && p.property_type !== type) return false;
      if (status !== ALL && p.status !== status) return false;
      if (member !== ALL && !p.assignee_ids.includes(member)) return false;
      return true;
    });
  }, [data, q, type, status, member]);

  async function doDelete() {
    if (!deleting) return;
    try {
      const c = await projectLinkCounts(deleting.id);
      if (c.leads || c.visits) {
        toast.error(`Cannot delete: this project is linked to ${c.leads} lead(s) and ${c.visits} site visit(s). Move them to another project first.`);
        return;
      }
      await deleteProject(deleting.id);
      toast.success("Project deleted successfully.");
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Projects"
        description={`${data.length} projects`}
        action={canEdit ? <Button onClick={() => setEditing(null)}><Plus className="mr-1 h-4 w-4" />Add Project</Button> : undefined}
      />
      <div className="mb-4 grid gap-2 md:grid-cols-4">
        <Input placeholder="Search name, developer, location…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Picker value={type} onChange={setType} options={[{ value: ALL, label: "All types" }, ...PROPERTY_TYPES]} />
        <Picker value={status} onChange={setStatus} options={[{ value: ALL, label: "All statuses" }, ...PROJECT_STATUSES]} />
        <Picker value={member} onChange={setMember} options={[{ value: ALL, label: "All team members" }, ...profiles.map((p) => ({ value: p.id, label: p.full_name }))]} />
      </div>
      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {!isLoading && !list.length && <p className="text-sm text-muted-foreground">No projects match your filters.</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((p) => (
          <Card key={p.id}>
            <CardContent className="space-y-2 p-5 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-base font-semibold">{p.name}</p>
                  <p className="text-muted-foreground">{p.developer} · {p.location}{p.sector ? `, ${p.sector}` : ""}</p>
                </div>
                <div className="flex items-center gap-1">
                  <StatusBadge value={p.status} />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Project actions"><MoreVertical className="h-4 w-4" /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setViewing(p)}><Eye className="mr-2 h-4 w-4" />View Details</DropdownMenuItem>
                      {canEdit && <DropdownMenuItem onClick={() => setEditing(p)}><Pencil className="mr-2 h-4 w-4" />Edit Project</DropdownMenuItem>}
                      {canAssign && <DropdownMenuItem onClick={() => setAssigning(p)}><Users className="mr-2 h-4 w-4" />Assign Project</DropdownMenuItem>}
                      {canEdit && <DropdownMenuItem className="text-destructive" onClick={() => setDeleting(p)}><Trash2 className="mr-2 h-4 w-4" />Delete Project</DropdownMenuItem>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
              <p>{labelFor(p.property_type)} · {p.configuration ?? "—"}</p>
              <p className="font-medium">{formatBudget(p.price_min, p.price_max)}</p>
              <p className="text-muted-foreground">Area: {p.area ?? "—"} · Possession: {p.possession ?? "—"}</p>
              <p className="text-xs text-muted-foreground">RERA: {p.rera_number ?? "—"}</p>
              {p.description && <p className="text-muted-foreground">{p.description}</p>}
              <p className="text-xs"><span className="text-muted-foreground">Assigned: </span>{p.assignee_ids.length ? p.assignee_ids.map(nameOf).join(", ") : "—"}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {editing !== undefined && (
        <ProjectDialog project={editing} profiles={profiles} canAssign={canAssign} onClose={() => setEditing(undefined)} onSaved={refresh} />
      )}
      {assigning && (
        <AssignDialog project={assigning} profiles={profiles} onClose={() => setAssigning(null)} onSaved={refresh} />
      )}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{viewing?.name}</DialogTitle></DialogHeader>
          {viewing && (
            <div className="space-y-3 text-sm">
              {viewing.image_url && <img src={viewing.image_url} alt={viewing.name} className="h-40 w-full rounded-md object-cover" />}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                {([
                  ["Developer", viewing.developer], ["Type", labelFor(viewing.property_type)], ["Status", labelFor(viewing.status)],
                  ["Location", viewing.location], ["City", viewing.city], ["State", viewing.state], ["Sector", viewing.sector],
                  ["Configuration", viewing.configuration], ["Price", formatBudget(viewing.price_min, viewing.price_max)],
                  ["Area", viewing.area], ["Possession", viewing.possession], ["RERA", viewing.rera_number],
                  ["Assigned", viewing.assignee_ids.map(nameOf).join(", ")],
                ] as [string, string | null][]).map(([k, v]) => (
                  <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd>{v || "—"}</dd></div>
                ))}
              </dl>
              {viewing.description && <div><p className="text-xs text-muted-foreground">Description</p><p>{viewing.description}</p></div>}
              {viewing.amenities && <div><p className="text-xs text-muted-foreground">Amenities</p><p>{viewing.amenities}</p></div>}
              <div className="flex gap-3">
                {viewing.website_url && <a className="text-primary underline" href={viewing.website_url} target="_blank" rel="noreferrer">Website</a>}
                {viewing.brochure_url && <a className="text-primary underline" href={viewing.brochure_url} target="_blank" rel="noreferrer">Brochure</a>}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete project</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to delete this project?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); void doDelete(); }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

type ProfileLite = { id: string; full_name: string; is_active: boolean };

function MemberChecklist({ profiles, value, onChange }: { profiles: ProfileLite[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="grid max-h-48 gap-2 overflow-y-auto rounded-md border p-3 sm:grid-cols-2">
      {profiles.filter((p) => p.is_active || value.includes(p.id)).map((p) => (
        <label key={p.id} className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={value.includes(p.id)}
            onCheckedChange={(c) => onChange(c ? [...value, p.id] : value.filter((x) => x !== p.id))}
          />
          {p.full_name}
        </label>
      ))}
    </div>
  );
}

function AssignDialog({ project, profiles, onClose, onSaved }: { project: ProjectWithTeam; profiles: ProfileLite[]; onClose: () => void; onSaved: () => void }) {
  const [sel, setSel] = useState<string[]>(project.assignee_ids);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      await setProjectAssignees(project.id, sel, project.assignee_ids);
      toast.success("Project assignment updated successfully.");
      onSaved(); onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Assign {project.name}</DialogTitle></DialogHeader>
        <MemberChecklist profiles={profiles} value={sel} onChange={setSel} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const EMPTY = {
  name: "", developer: "", property_type: "residential", location: "", city: "", state: "", sector: "",
  configuration: "", price_min: "", price_max: "", area: "", possession: "", status: "upcoming",
  rera_number: "", description: "", amenities: "", image_url: "", website_url: "", brochure_url: "",
};

function ProjectDialog({ project, profiles, canAssign, onClose, onSaved }: {
  project: ProjectWithTeam | null; profiles: ProfileLite[]; canAssign: boolean; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState<Record<keyof typeof EMPTY, string>>(EMPTY);
  const [team, setTeam] = useState<string[]>(project?.assignee_ids ?? []);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!project) return;
    const f = { ...EMPTY };
    (Object.keys(EMPTY) as (keyof typeof EMPTY)[]).forEach((k) => {
      const v = (project as Record<string, unknown>)[k];
      f[k] = v == null ? "" : String(v);
    });
    setForm(f);
  }, [project]);
  const set = (k: keyof typeof EMPTY) => (v: string) => setForm((s) => ({ ...s, [k]: v }));
  const txt = (k: keyof typeof EMPTY, label: string, ph?: string) => (
    <div className="space-y-1"><Label>{label}</Label><Input value={form[k]} placeholder={ph} onChange={(e) => set(k)(e.target.value)} /></div>
  );

  async function save() {
    if (!form.name.trim()) { toast.error("Project name is required."); return; }
    const min = form.price_min ? Number(form.price_min) : null;
    const max = form.price_max ? Number(form.price_max) : null;
    if ((min != null && isNaN(min)) || (max != null && isNaN(max))) { toast.error("Prices must be numbers."); return; }
    if (min != null && max != null && min > max) { toast.error("Minimum price cannot exceed maximum price."); return; }
    const n = (v: string) => (v.trim() ? v.trim() : null);
    const payload: ProjectInsert = {
      name: form.name.trim(), developer: n(form.developer), property_type: form.property_type as NonNullable<ProjectInsert["property_type"]>,
      location: n(form.location), city: n(form.city), state: n(form.state), sector: n(form.sector),
      configuration: n(form.configuration), price_min: min, price_max: max, area: n(form.area), possession: n(form.possession),
      status: form.status as NonNullable<ProjectInsert["status"]>, rera_number: n(form.rera_number), description: n(form.description),
      amenities: n(form.amenities), image_url: n(form.image_url), website_url: n(form.website_url), brochure_url: n(form.brochure_url),
    };
    setBusy(true);
    try {
      const id = await saveProject(project?.id ?? null, payload);
      if (canAssign) await setProjectAssignees(id, team, project?.assignee_ids ?? []);
      toast.success(project ? "Project updated successfully." : "Project added successfully.");
      onSaved(); onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader><DialogTitle>{project ? "Edit Project" : "Add Project"}</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {txt("name", "Project name *")}
          {txt("developer", "Developer / Builder")}
          <div className="space-y-1"><Label>Project type</Label><Picker value={form.property_type} onChange={set("property_type")} options={PROPERTY_TYPES} /></div>
          <div className="space-y-1"><Label>Project status</Label><Picker value={form.status} onChange={set("status")} options={FORM_STATUSES.map((s) => ({ value: s, label: labelFor(s) }))} /></div>
          {txt("location", "Location")}
          {txt("city", "City")}
          {txt("state", "State")}
          {txt("sector", "Sector / Locality")}
          {txt("configuration", "Configuration", "2 BHK, 3 BHK")}
          {txt("area", "Area / Size range", "1200–2400 sq ft")}
          <div className="space-y-1"><Label>Minimum price (₹)</Label><Input type="number" value={form.price_min} onChange={(e) => set("price_min")(e.target.value)} /></div>
          <div className="space-y-1"><Label>Maximum price (₹)</Label><Input type="number" value={form.price_max} onChange={(e) => set("price_max")(e.target.value)} /></div>
          {txt("possession", "Possession date", "Dec 2027")}
          {txt("rera_number", "RERA number")}
          {txt("image_url", "Cover image URL")}
          {txt("website_url", "Website URL")}
          {txt("brochure_url", "Brochure URL")}
        </div>
        <div className="space-y-1"><Label>Description</Label><Textarea value={form.description} onChange={(e) => set("description")(e.target.value)} /></div>
        <div className="space-y-1"><Label>Amenities</Label><Textarea value={form.amenities} placeholder="Clubhouse, pool, gym…" onChange={(e) => set("amenities")(e.target.value)} /></div>
        {canAssign && <div className="space-y-1"><Label>Assigned team members</Label><MemberChecklist profiles={profiles} value={team} onChange={setTeam} /></div>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{project ? "Save Changes" : "Add Project"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
