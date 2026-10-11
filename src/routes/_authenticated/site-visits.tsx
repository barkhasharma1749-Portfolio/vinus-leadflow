import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CalendarClock, Check, MoreHorizontal, Pencil, Plus, Trash2, XCircle } from "lucide-react";
import {
  createSiteVisit, deleteSiteVisit, fetchCurrentProfile, fetchLeads, fetchProfiles, fetchProjects, fetchSiteVisits, updateSiteVisit,
  type SiteVisitRelated,
} from "@/lib/crm/api";
import { StatusBadge } from "@/components/crm/status-badge";
import { PageHeader } from "@/components/crm/app-shell";
import { Picker } from "@/components/crm/lead-form-dialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export const Route = createFileRoute("/_authenticated/site-visits")({
  head: () => ({
    meta: [
      { title: "Site Visits — Vinus Consulting CRM" },
      { name: "description", content: "Planned and completed property site visits." },
      { property: "og:title", content: "Site Visits — Vinus Consulting CRM" },
      { property: "og:description", content: "Planned and completed property site visits." },
    ],
  }),
  component: SiteVisitsPage,
});

const TZ = "Asia/Kolkata";
const istDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
const istTime = (d: Date) => d.toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const fromIst = (date: string, time: string) => new Date(`${date}T${time || "11:00"}:00+05:30`).toISOString();
const addDays = (day: string, n: number) => istDay(new Date(new Date(`${day}T12:00:00+05:30`).getTime() + n * 864e5));
const fmt = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const appendNote = (prev: string | null, line: string) => [prev, line].filter(Boolean).join("\n");

type ActionKind = "reschedule" | "complete" | "cancel" | "delete";

function SiteVisitsPage() {
  const qc = useQueryClient();
  const { data = [], isLoading, error } = useQuery({ queryKey: ["site-visits"], queryFn: () => fetchSiteVisits() });
  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: fetchProjects });
  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: fetchProfiles });
  const { data: me } = useQuery({ queryKey: ["current-profile"], queryFn: fetchCurrentProfile });

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [dateF, setDateF] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [project, setProject] = useState("");
  const [salesperson, setSalesperson] = useState("");
  const [editing, setEditing] = useState<SiteVisitRelated | "new" | null>(null);
  const [action, setAction] = useState<{ kind: ActionKind; visit: SiteVisitRelated } | null>(null);

  const rows = useMemo(() => {
    const now = new Date();
    const today = istDay(now);
    const term = q.trim().toLowerCase();
    return data.filter((v) => {
      const d = new Date(v.visit_at);
      const day = istDay(d);
      if (status && v.status !== status) return false;
      if (dateF === "today" && day !== today) return false;
      if (dateF === "tomorrow" && day !== addDays(today, 1)) return false;
      if (dateF === "week" && (day < today || day > addDays(today, 6))) return false;
      if (dateF === "upcoming" && d < now) return false;
      if (dateF === "past" && d >= now) return false;
      if (dateF === "custom" && ((from && day < from) || (to && day > to))) return false;
      if (project && v.project_id !== project) return false;
      if (salesperson && v.salesperson_id !== salesperson) return false;
      if (term && ![v.lead?.full_name, v.lead?.mobile].some((x) => x?.toLowerCase().includes(term))) return false;
      return true;
    });
  }, [data, q, status, dateF, from, to, project, salesperson]);

  const refresh = () => qc.invalidateQueries();

  return (
    <div>
      <PageHeader
        title="Site Visits"
        description={`${rows.length} of ${data.length} visits`}
        action={<Button onClick={() => setEditing("new")}><Plus className="mr-2 size-4" /> Add Site Visit</Button>}
      />

      <Card className="mb-4 grid gap-3 p-4 md:grid-cols-5">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search lead name or mobile" />
        <Picker value={status} onChange={setStatus} placeholder="All statuses" options={[
          { value: "planned", label: "Planned" }, { value: "rescheduled", label: "Rescheduled" },
          { value: "completed", label: "Completed" }, { value: "cancelled", label: "Cancelled" },
        ]} />
        <Picker value={dateF} onChange={setDateF} placeholder="Any date" options={[
          { value: "today", label: "Today" }, { value: "tomorrow", label: "Tomorrow" }, { value: "week", label: "This Week" },
          { value: "upcoming", label: "Upcoming" }, { value: "past", label: "Past" }, { value: "custom", label: "Custom Range" },
        ]} />
        <Picker value={project} onChange={setProject} placeholder="All projects" options={projects.map((p) => ({ value: p.id, label: p.name }))} />
        <Picker value={salesperson} onChange={setSalesperson} placeholder="All salespeople" options={profiles.map((p) => ({ value: p.id, label: p.full_name }))} />
        {dateF === "custom" && (
          <div className="flex gap-2 md:col-span-2">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          </div>
        )}
      </Card>

      <Card className="overflow-x-auto p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Lead</TableHead><TableHead>Mobile</TableHead><TableHead>Project</TableHead>
              <TableHead>Date & time</TableHead><TableHead>Salesperson</TableHead><TableHead>Pickup</TableHead>
              <TableHead>Status</TableHead><TableHead>Feedback</TableHead><TableHead>Next action</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={10}>Loading…</TableCell></TableRow>}
            {error && <TableRow><TableCell colSpan={10} className="text-destructive">Unable to load site visits: {(error as Error).message}</TableCell></TableRow>}
            {!isLoading && !error && rows.length === 0 && (
              <TableRow><TableCell colSpan={10} className="py-10 text-center text-muted-foreground">No site visits found.</TableCell></TableRow>
            )}
            {rows.map((v) => (
              <TableRow key={v.id}>
                <TableCell className="font-medium">
                  {v.lead ? <Link to="/leads/$leadId" params={{ leadId: v.lead.id }} className="hover:underline">{v.lead.full_name}</Link> : "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap">{v.lead?.mobile ?? "—"}</TableCell>
                <TableCell>{v.project?.name ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap">{fmt(v.visit_at)}</TableCell>
                <TableCell>{v.salesperson?.full_name ?? "—"}</TableCell>
                <TableCell>{v.pickup_required ? "Yes" : "No"}</TableCell>
                <TableCell><StatusBadge value={v.status} /></TableCell>
                <TableCell className="max-w-xs">{v.feedback ?? "—"}</TableCell>
                <TableCell className="max-w-xs">{v.next_action ?? "—"}</TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon" variant="ghost" aria-label="Site visit actions"><MoreHorizontal className="size-4" /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setEditing(v)}><Pencil className="mr-2 size-4" /> Edit</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setAction({ kind: "reschedule", visit: v })}><CalendarClock className="mr-2 size-4" /> Reschedule</DropdownMenuItem>
                      <DropdownMenuItem disabled={v.status === "completed"} onClick={() => setAction({ kind: "complete", visit: v })}><Check className="mr-2 size-4" /> Mark Completed</DropdownMenuItem>
                      <DropdownMenuItem disabled={v.status === "cancelled"} onClick={() => setAction({ kind: "cancel", visit: v })}><XCircle className="mr-2 size-4" /> Cancel Visit</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive" onClick={() => setAction({ kind: "delete", visit: v })}><Trash2 className="mr-2 size-4" /> Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <VisitDialog open={editing !== null} visit={editing === "new" ? null : editing} meId={me?.id ?? null} onClose={() => setEditing(null)} onSaved={refresh} />
      <ActionDialog action={action} meId={me?.id ?? null} onClose={() => setAction(null)} onDone={refresh} />
    </div>
  );
}

function VisitDialog({ open, visit, meId, onClose, onSaved }: {
  open: boolean; visit: SiteVisitRelated | null; meId: string | null; onClose: () => void; onSaved: () => void;
}) {
  const { data: leads = [] } = useQuery({ queryKey: ["leads", "picker"], queryFn: () => fetchLeads({}), enabled: open });
  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: fetchProjects });
  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: fetchProfiles });
  const empty = { lead_id: "", project_id: "", date: "", time: "", salesperson_id: "", pickup: "no", pickup_address: "", status: "planned", feedback: "", next_action: "", notes: "" };
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const d = visit ? new Date(visit.visit_at) : new Date(Date.now() + 864e5);
    setF({
      lead_id: visit?.lead_id ?? "",
      project_id: visit?.project_id ?? "",
      date: istDay(d),
      time: visit ? istTime(d) : "11:00",
      salesperson_id: visit?.salesperson_id ?? "",
      pickup: visit?.pickup_required ? "yes" : "no",
      pickup_address: visit?.pickup_address ?? "",
      status: visit?.status ?? "planned",
      feedback: visit?.feedback ?? "",
      next_action: visit?.next_action ?? "",
      notes: visit?.notes ?? "",
    });
  }, [open, visit]);

  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const lead = leads.find((l) => l.id === f.lead_id);
  const mobile = lead?.mobile ?? (visit?.lead?.id === f.lead_id ? visit?.lead?.mobile : "") ?? "";
  const pickLead = (id: string) => {
    const l = leads.find((x) => x.id === id);
    setF((p) => ({ ...p, lead_id: id, project_id: p.project_id || l?.project_id || "", salesperson_id: p.salesperson_id || l?.owner_id || meId || "" }));
  };

  async function save() {
    if (!f.lead_id) return void toast.error("Please select a lead.");
    if (!f.project_id) return void toast.error("Please select a project.");
    if (!f.date || !f.time) return void toast.error("Please choose the visit date and time.");
    if (!f.salesperson_id) return void toast.error("Please select a salesperson.");
    setBusy(true);
    const payload = {
      lead_id: f.lead_id,
      project_id: f.project_id,
      visit_at: fromIst(f.date, f.time),
      salesperson_id: f.salesperson_id,
      pickup_required: f.pickup === "yes",
      pickup_address: f.pickup === "yes" ? f.pickup_address.trim() || null : null,
      status: f.status as SiteVisitRelated["status"],
      feedback: f.feedback.trim() || null,
      next_action: f.next_action.trim() || null,
      notes: f.notes.trim() || null,
    };
    try {
      if (visit) {
        await updateSiteVisit(visit.id, payload, { title: "Site visit updated", actorId: meId });
        toast.success("Site visit updated successfully.");
      } else {
        try { await createSiteVisit({ ...payload, created_by: meId }); }
        catch (e) { throw new Error(`Unable to create site visit: ${(e as Error).message}`); }
        toast.success("Site visit added successfully.");
      }
      onSaved(); onClose();
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  }

  const statusOptions = [
    { value: "planned", label: "Planned" }, { value: "rescheduled", label: "Rescheduled" },
    { value: "completed", label: "Completed" }, { value: "cancelled", label: "Cancelled" },
    ...(visit && !["planned", "rescheduled", "completed", "cancelled"].includes(visit.status)
      ? [{ value: visit.status, label: visit.status.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) }] : []),
  ];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{visit ? "Edit Site Visit" : "Add Site Visit"}</DialogTitle>
          <DialogDescription>Times are in Indian Standard Time (IST). * Required.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Lead *" wide>
            <Picker value={f.lead_id} onChange={pickLead} placeholder="Select lead" options={leads.map((l) => ({ value: l.id, label: `${l.full_name} · ${l.lead_code}` }))} />
          </F>
          <F label="Mobile"><Input value={mobile} readOnly placeholder="Shown after selecting a lead" /></F>
          <F label="Project *"><Picker value={f.project_id} onChange={set("project_id")} placeholder="Select project" options={projects.map((p) => ({ value: p.id, label: p.name }))} /></F>
          <F label="Visit Date *"><Input type="date" value={f.date} onChange={(e) => set("date")(e.target.value)} /></F>
          <F label="Visit Time *"><Input type="time" value={f.time} onChange={(e) => set("time")(e.target.value)} /></F>
          <F label="Salesperson *">
            <Picker value={f.salesperson_id} onChange={set("salesperson_id")} placeholder="Select salesperson"
              options={profiles.filter((p) => p.is_active || p.id === f.salesperson_id).map((p) => ({ value: p.id, label: p.full_name }))} />
          </F>
          <F label="Pickup Required"><Picker value={f.pickup} onChange={(v) => set("pickup")(v || "no")} placeholder="No" options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} /></F>
          {f.pickup === "yes" && <F label="Pickup Location" wide><Input value={f.pickup_address} onChange={(e) => set("pickup_address")(e.target.value)} maxLength={300} /></F>}
          <F label="Status"><Picker value={f.status} onChange={(v) => set("status")(v || "planned")} placeholder="Planned" options={statusOptions} /></F>
          <F label="Next Action"><Input value={f.next_action} onChange={(e) => set("next_action")(e.target.value)} maxLength={300} /></F>
          <F label="Feedback" wide><Textarea rows={2} maxLength={1000} value={f.feedback} onChange={(e) => set("feedback")(e.target.value)} /></F>
          <F label="Notes" wide><Textarea rows={2} maxLength={2000} value={f.notes} onChange={(e) => set("notes")(e.target.value)} /></F>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy ? "Saving…" : visit ? "Save Changes" : "Add Site Visit"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ActionDialog({ action, meId, onClose, onDone }: {
  action: { kind: ActionKind; visit: SiteVisitRelated } | null; meId: string | null; onClose: () => void; onDone: () => void;
}) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [text, setText] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!action) return;
    const d = new Date(action.visit.visit_at);
    setDate(istDay(d)); setTime(istTime(d));
    setText(action.kind === "complete" ? action.visit.feedback ?? "" : "");
    setNext(action.visit.next_action ?? "");
  }, [action]);

  if (!action) return null;
  const { kind, visit } = action;
  const stamp = new Date().toLocaleDateString("en-IN", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric" });

  const meta = {
    reschedule: { title: "Reschedule Site Visit", button: "Confirm Reschedule" },
    complete: { title: "Mark Site Visit Completed", button: "Mark Completed" },
    cancel: { title: "Cancel Site Visit", button: "Cancel Visit" },
    delete: { title: "Delete Site Visit", button: "Delete" },
  }[kind];

  async function confirm() {
    setBusy(true);
    try {
      if (kind === "reschedule") {
        if (!date || !time) throw new Error("Please choose the new date and time.");
        const line = `[${stamp}] Rescheduled from ${fmt(visit.visit_at)} to ${fmt(fromIst(date, time))}${text.trim() ? ` — Reason: ${text.trim()}` : ""}`;
        await updateSiteVisit(visit.id, { visit_at: fromIst(date, time), status: "rescheduled", notes: appendNote(visit.notes, line) },
          { title: "Site visit rescheduled", body: line, actorId: meId });
        toast.success("Site visit rescheduled successfully.");
      } else if (kind === "complete") {
        await updateSiteVisit(visit.id, { status: "completed", feedback: text.trim() || null, next_action: next.trim() || null },
          { title: "Site visit completed", body: text.trim() || null, actorId: meId });
        toast.success("Site visit marked as completed.");
      } else if (kind === "cancel") {
        const line = `[${stamp}] Cancelled${text.trim() ? ` — Reason: ${text.trim()}` : ""}`;
        await updateSiteVisit(visit.id, { status: "cancelled", notes: appendNote(visit.notes, line) },
          { title: "Site visit cancelled", body: text.trim() || null, actorId: meId });
        toast.success("Site visit cancelled.");
      } else {
        await deleteSiteVisit(visit.id);
        toast.success("Site visit deleted successfully.");
      }
      onDone(); onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{meta.title}</DialogTitle>
          <DialogDescription>
            {visit.lead?.full_name} · {visit.project?.name ?? "No project"} · {fmt(visit.visit_at)}
            {kind === "delete" && <><br />Are you sure you want to delete this site visit? The lead and project will not be affected.</>}
            {kind === "cancel" && <><br />Are you sure you want to cancel this site visit? The record will be kept.</>}
          </DialogDescription>
        </DialogHeader>
        {kind === "reschedule" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <F label="New Date *"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></F>
            <F label="New Time *"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></F>
            <F label="Reason for Rescheduling" wide><Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} /></F>
          </div>
        )}
        {kind === "complete" && (
          <div className="grid gap-3">
            <F label="Feedback"><Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} /></F>
            <F label="Next Action"><Input value={next} onChange={(e) => setNext(e.target.value)} maxLength={300} /></F>
          </div>
        )}
        {kind === "cancel" && <F label="Cancellation reason (optional)"><Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} /></F>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{kind === "cancel" ? "Keep Visit" : "Cancel"}</Button>
          <Button variant={kind === "delete" || kind === "cancel" ? "destructive" : "default"} onClick={confirm} disabled={busy}>
            {busy ? "Saving…" : meta.button}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function F({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={`space-y-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
