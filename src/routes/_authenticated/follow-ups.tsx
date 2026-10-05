import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CalendarCheck, Clock, User, Phone, CheckCircle2, Pencil, Trash2, Check, Plus, ArrowUpDown } from "lucide-react";

import {
  createFollowUp, deleteFollowUp, fetchCurrentProfile, fetchFollowUps, fetchLeads, fetchProfiles, updateFollowUp,
  type FollowUpRelated,
} from "@/lib/crm/api";
import { FOLLOWUP_TYPES } from "@/lib/crm/constants";
import { Picker } from "@/components/crm/lead-form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/follow-ups")({
  head: () => ({
    meta: [
      { title: "Follow-ups — Vinus Consulting CRM" },
      { name: "description", content: "Track today's, upcoming and overdue lead follow-ups." },
      { property: "og:title", content: "Follow-ups — Vinus Consulting CRM" },
      { property: "og:description", content: "Track today's, upcoming and overdue lead follow-ups." },
    ],
  }),
  component: FollowUpsPage,
});

const TZ = "Asia/Kolkata";
const istDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD
const istTime = (d: Date) => d.toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const fromIst = (date: string, time: string) => new Date(`${date}T${time || "10:00"}:00+05:30`).toISOString();
const addDays = (day: string, n: number) => istDay(new Date(new Date(`${day}T12:00:00+05:30`).getTime() + n * 864e5));

function classify(f: FollowUpRelated, now: Date) {
  const due = new Date(f.due_at);
  const today = istDay(now);
  const day = istDay(due);
  const open = f.status !== "completed" && f.status !== "cancelled";
  return {
    today: day === today && open,
    upcoming: day > today && f.status === "pending",
    overdue: due < now && f.status === "pending",
    completed: f.status === "completed",
  };
}

type SortKey = "date" | "time" | "lead" | "assignee" | "status";

function FollowUpsPage() {
  const qc = useQueryClient();
  const { data: followUps = [], isLoading, error } = useQuery({ queryKey: ["follow-ups"], queryFn: () => fetchFollowUps() });
  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: fetchProfiles });
  const { data: me } = useQuery({ queryKey: ["current-profile"], queryFn: fetchCurrentProfile });

  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);

  const [status, setStatus] = useState("");
  const [dateF, setDateF] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [assignee, setAssignee] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "date", dir: 1 });
  const [editing, setEditing] = useState<FollowUpRelated | null | "new">(null);
  const [completing, setCompleting] = useState<FollowUpRelated | null>(null);
  const [deleting, setDeleting] = useState<FollowUpRelated | null>(null);

  const counts = useMemo(() => {
    const c = { today: 0, upcoming: 0, overdue: 0, completed: 0 };
    for (const f of followUps) { const k = classify(f, now); (Object.keys(c) as (keyof typeof c)[]).forEach((x) => k[x] && c[x]++); }
    return c;
  }, [followUps, now]);

  const rows = useMemo(() => {
    const today = istDay(now);
    const term = q.trim().toLowerCase();
    const list = followUps.filter((f) => {
      const k = classify(f, now);
      const day = istDay(new Date(f.due_at));
      if (status === "overdue" ? !k.overdue : status && f.status !== status) return false;
      if (dateF === "today" && day !== today) return false;
      if (dateF === "tomorrow" && day !== addDays(today, 1)) return false;
      if (dateF === "week" && (day < today || day > addDays(today, 6))) return false;
      if (dateF === "upcoming" && !k.upcoming) return false;
      if (dateF === "overdue" && !k.overdue) return false;
      if (dateF === "custom" && ((from && day < from) || (to && day > to))) return false;
      if (assignee && f.assigned_to !== assignee) return false;
      if (term && ![f.lead?.full_name, f.lead?.mobile, f.lead?.lead_code].some((v) => v?.toLowerCase().includes(term))) return false;
      return true;
    });
    const val = (f: FollowUpRelated): string | number => {
      const d = new Date(f.due_at);
      switch (sort.key) {
        case "date": return d.getTime();
        case "time": return istTime(d);
        case "lead": return f.lead?.full_name?.toLowerCase() ?? "";
        case "assignee": return f.assignee?.full_name?.toLowerCase() ?? "";
        case "status": return f.status;
      }
    };
    // Default: open items first (nearest first), closed items after.
    return list.sort((a, b) => {
      if (sort.key === "date" && sort.dir === 1) {
        const ca = a.status === "pending" ? 0 : 1, cb = b.status === "pending" ? 0 : 1;
        if (ca !== cb) return ca - cb;
      }
      const va = val(a), vb = val(b);
      return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
    });
  }, [followUps, now, status, dateF, from, to, assignee, q, sort]);

  const refresh = () => qc.invalidateQueries();
  const sortBy = (key: SortKey) => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : 1 }));

  if (error) {
    return (
      <div className="p-8">
        <h1 className="text-3xl font-semibold">Follow-ups</h1>
        <div className="mt-6 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-destructive">
          Unable to load follow-ups.
          <div className="mt-1 text-sm">{error instanceof Error ? error.message : "Unknown error"}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Follow-ups</h1>
          <p className="mt-1 text-muted-foreground">Manage and track your lead follow-ups.</p>
        </div>
        <Button onClick={() => setEditing("new")}><Plus className="mr-2 size-4" /> Add Follow-up</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard title="Today" value={counts.today} icon={<CalendarCheck className="h-5 w-5" />} />
        <SummaryCard title="Upcoming" value={counts.upcoming} icon={<Clock className="h-5 w-5" />} />
        <SummaryCard title="Overdue" value={counts.overdue} icon={<Phone className="h-5 w-5" />} />
        <SummaryCard title="Completed" value={counts.completed} icon={<CheckCircle2 className="h-5 w-5" />} />
      </div>

      <div className="grid gap-3 rounded-xl border bg-background p-4 shadow-sm md:grid-cols-4">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search lead name, mobile, code" />
        <Picker value={status} onChange={setStatus} placeholder="All statuses" options={[
          { value: "pending", label: "Pending" }, { value: "completed", label: "Completed" },
          { value: "cancelled", label: "Cancelled" }, { value: "overdue", label: "Overdue" },
        ]} />
        <Picker value={dateF} onChange={setDateF} placeholder="Any date" options={[
          { value: "today", label: "Today" }, { value: "tomorrow", label: "Tomorrow" }, { value: "week", label: "This Week" },
          { value: "upcoming", label: "Upcoming" }, { value: "overdue", label: "Overdue" }, { value: "custom", label: "Custom Date Range" },
        ]} />
        <Picker value={assignee} onChange={setAssignee} placeholder="All team members" options={profiles.map((p) => ({ value: p.id, label: p.full_name }))} />
        {dateF === "custom" && (
          <div className="flex gap-2 md:col-span-2">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border bg-background shadow-sm">
        <div className="border-b px-5 py-4">
          <h2 className="font-semibold">All Follow-ups</h2>
          <p className="text-sm text-muted-foreground">{rows.length} follow-up{rows.length === 1 ? "" : "s"}</p>
        </div>

        {isLoading ? (
          <div className="p-10 text-center text-muted-foreground">Loading follow-ups...</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">No follow-ups found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30 text-left">
                  <SortTh label="Lead" onClick={() => sortBy("lead")} />
                  <th className="px-5 py-3 font-medium">Mobile</th>
                  <SortTh label="Assigned To" onClick={() => sortBy("assignee")} />
                  <th className="px-5 py-3 font-medium">
                    <button className="inline-flex items-center gap-1" onClick={() => sortBy("date")}>Date <ArrowUpDown className="size-3" /></button>
                    {" & "}
                    <button className="inline-flex items-center gap-1" onClick={() => sortBy("time")}>Time <ArrowUpDown className="size-3" /></button>
                  </th>
                  <SortTh label="Status" onClick={() => sortBy("status")} />
                  <th className="px-5 py-3 font-medium">Notes</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const due = new Date(item.due_at);
                  const k = classify(item, now);
                  const label = item.status === "pending" ? (k.overdue ? "Overdue" : "Pending") : item.status[0]!.toUpperCase() + item.status.slice(1);
                  const tone = item.status === "completed" ? "bg-accent/15 text-accent-foreground"
                    : k.overdue ? "bg-destructive/10 text-destructive"
                    : item.status === "pending" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground";
                  return (
                    <tr key={item.id} className="border-b last:border-0 hover:bg-muted/20">
                      <td className="px-5 py-4">
                        <div className="font-medium">{item.lead?.full_name ?? "Unknown Lead"}</div>
                        {item.lead?.lead_code && <div className="text-xs text-muted-foreground">{item.lead.lead_code}</div>}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">{item.lead?.mobile ?? "—"}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2"><User className="h-4 w-4 text-muted-foreground" />{item.assignee?.full_name ?? "Unassigned"}</div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div>{due.toLocaleDateString("en-IN", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric" })}</div>
                        <div className="text-xs text-muted-foreground">{due.toLocaleTimeString("en-IN", { timeZone: TZ, hour: "2-digit", minute: "2-digit" })}</div>
                      </td>
                      <td className="px-5 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}>{label}</span></td>
                      <td className="max-w-xs px-5 py-4 text-muted-foreground">
                        {item.notes || "—"}
                        {item.outcome && <div className="mt-1 text-xs">Outcome: {item.outcome}</div>}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        {item.status === "pending" && (
                          <Button size="icon" variant="ghost" aria-label="Mark completed" title="Mark completed" onClick={() => setCompleting(item)}><Check className="size-4" /></Button>
                        )}
                        <Button size="icon" variant="ghost" aria-label="Edit follow-up" title="Edit" onClick={() => setEditing(item)}><Pencil className="size-4" /></Button>
                        <Button size="icon" variant="ghost" aria-label="Delete follow-up" title="Delete" className="text-destructive" onClick={() => setDeleting(item)}><Trash2 className="size-4" /></Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <FollowUpDialog
        open={editing !== null}
        followUp={editing === "new" ? null : editing}
        meId={me?.id ?? null}
        onClose={() => setEditing(null)}
        onSaved={refresh}
      />
      <CompleteDialog item={completing} meId={me?.id ?? null} onClose={() => setCompleting(null)} onDone={refresh} />

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete follow-up</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to delete this follow-up?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!deleting) return;
                try { await deleteFollowUp(deleting.id); toast.success("Follow-up deleted successfully."); refresh(); }
                catch (e) { toast.error((e as Error).message); }
                setDeleting(null);
              }}
            >Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function FollowUpDialog({ open, followUp, meId, onClose, onSaved }: {
  open: boolean; followUp: FollowUpRelated | null; meId: string | null; onClose: () => void; onSaved: () => void;
}) {
  const { data: leads = [] } = useQuery({ queryKey: ["leads", "picker"], queryFn: () => fetchLeads({}), enabled: open });
  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: fetchProfiles });
  const [f, setF] = useState({ lead_id: "", assigned_to: "", date: "", time: "", status: "pending", type: "call", notes: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const d = followUp ? new Date(followUp.due_at) : new Date(Date.now() + 3600e3);
    setF({
      lead_id: followUp?.lead_id ?? "",
      assigned_to: followUp?.assigned_to ?? "",
      date: istDay(d),
      time: istTime(d),
      status: followUp?.status ?? "pending",
      type: followUp?.type ?? "call",
      notes: followUp?.notes ?? "",
    });
  }, [open, followUp]);

  const lead = leads.find((l) => l.id === f.lead_id) ?? (followUp?.lead && followUp.lead.id === f.lead_id ? followUp.lead : null);
  const active = profiles.filter((p) => p.is_active || p.id === f.assigned_to);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const pickLead = (id: string) => {
    const l = leads.find((x) => x.id === id);
    setF((p) => ({ ...p, lead_id: id, assigned_to: p.assigned_to || l?.owner_id || meId || "" }));
  };

  async function save() {
    if (!f.lead_id) return void toast.error("Please select a lead.");
    if (!f.date || !f.time) return void toast.error("Please choose a follow-up date and time.");
    setBusy(true);
    const payload = {
      lead_id: f.lead_id,
      assigned_to: f.assigned_to || null,
      due_at: fromIst(f.date, f.time),
      status: f.status as FollowUpRelated["status"],
      type: f.type as FollowUpRelated["type"],
      notes: f.notes.trim() || null,
      ...(f.status === "completed" && followUp?.status !== "completed" ? { completed_at: new Date().toISOString() } : {}),
    };
    try {
      if (followUp) {
        await updateFollowUp(followUp.id, payload, meId);
        toast.success("Follow-up updated successfully.");
      } else {
        try { await createFollowUp({ ...payload, created_by: meId }); }
        catch (e) { throw new Error(`Unable to create follow-up: ${(e as Error).message}`); }
        toast.success("Follow-up added successfully.");
      }
      onSaved(); onClose();
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{followUp ? "Edit Follow-up" : "Add Follow-up"}</DialogTitle>
          <DialogDescription>Times are in Indian Standard Time (IST).</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs text-muted-foreground">Lead *</Label>
            <Picker value={f.lead_id} onChange={pickLead} placeholder="Select lead"
              options={leads.map((l) => ({ value: l.id, label: `${l.full_name} · ${l.lead_code}` }))} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Mobile</Label>
            <Input value={lead?.mobile ?? ""} readOnly placeholder="Shown after selecting a lead" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Assigned To</Label>
            <Picker value={f.assigned_to} onChange={set("assigned_to")} placeholder="Unassigned" options={active.map((p) => ({ value: p.id, label: p.full_name }))} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Follow-up Date *</Label>
            <Input type="date" value={f.date} onChange={(e) => set("date")(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Follow-up Time *</Label>
            <Input type="time" value={f.time} onChange={(e) => set("time")(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Status</Label>
            <Picker value={f.status} onChange={(v) => set("status")(v || "pending")} placeholder="Pending" options={[
              { value: "pending", label: "Pending" }, { value: "completed", label: "Completed" }, { value: "cancelled", label: "Cancelled" },
              ...(followUp && !["pending", "completed", "cancelled"].includes(followUp.status) ? [{ value: followUp.status, label: followUp.status[0]!.toUpperCase() + followUp.status.slice(1) }] : []),
            ]} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Type</Label>
            <Picker value={f.type} onChange={(v) => set("type")(v || "call")} placeholder="Call" options={FOLLOWUP_TYPES.map((t) => ({ value: t.value, label: t.label }))} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs text-muted-foreground">Notes</Label>
            <Textarea rows={3} maxLength={1000} value={f.notes} onChange={(e) => set("notes")(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy ? "Saving…" : followUp ? "Save Changes" : "Add Follow-up"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CompleteDialog({ item, meId, onClose, onDone }: { item: FollowUpRelated | null; meId: string | null; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setNote(""), [item]);
  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Mark follow-up completed</DialogTitle>
          <DialogDescription>{item?.lead?.full_name} — add an optional completion note.</DialogDescription>
        </DialogHeader>
        <Textarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Outcome (optional)" />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={async () => {
            if (!item) return;
            setBusy(true);
            try {
              await updateFollowUp(item.id, { status: "completed", completed_at: new Date().toISOString(), outcome: note.trim() || null }, meId);
              toast.success("Follow-up marked as completed.");
              onDone(); onClose();
            } catch (e) { toast.error((e as Error).message.replace("Unable to update follow-up", "Unable to mark follow-up as completed")); }
            finally { setBusy(false); }
          }}>Mark Completed</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SortTh({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <th className="px-5 py-3 font-medium">
      <button className="inline-flex items-center gap-1" onClick={onClick}>{label} <ArrowUpDown className="size-3" /></button>
    </th>
  );
}

function SummaryCard({ title, value, icon }: { title: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-background p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-2 text-3xl font-semibold">{value}</p>
        </div>
        <div className="rounded-lg bg-primary/10 p-3 text-primary">{icon}</div>
      </div>
    </div>
  );
}
