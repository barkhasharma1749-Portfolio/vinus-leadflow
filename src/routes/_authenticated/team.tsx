import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, MoreVertical, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { deleteTeamMember, fetchMyPermissions, fetchProfiles, saveTeamMember, type Profile } from "@/lib/crm/api";
import { DEPARTMENTS, DESIGNATIONS, labelFor } from "@/lib/crm/constants";
import { PageHeader } from "@/components/crm/app-shell";
import { Picker } from "@/components/crm/lead-form-dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/team")({
  head: () => ({
    meta: [
      { title: "Team Management — Vinus Consulting CRM" },
      { name: "description", content: "Manage CRM team members, departments, designations and reporting managers." },
      { property: "og:title", content: "Team Management — Vinus Consulting CRM" },
      { property: "og:description", content: "Manage CRM team members, departments, designations and reporting managers." },
    ],
  }),
  component: TeamPage,
});

const ALL = "__all";

function TeamPage() {
  const qc = useQueryClient();
  const { data: members = [], isLoading } = useQuery({ queryKey: ["profiles"], queryFn: fetchProfiles });
  const { data: perms } = useQuery({ queryKey: ["my-perms"], queryFn: fetchMyPermissions });
  const isAdmin = !!perms?.isAdmin;
  const [dept, setDept] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Profile | null | undefined>(undefined);
  const [viewing, setViewing] = useState<Profile | null>(null);
  const [deleting, setDeleting] = useState<Profile | null>(null);
  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.full_name ?? "—";
  const refresh = () => qc.invalidateQueries({ queryKey: ["profiles"] });

  const list = useMemo(() => members.filter((m) => {
    if (dept !== ALL && m.department !== dept) return false;
    if (status !== ALL && String(m.is_active) !== status) return false;
    if (q && !`${m.full_name} ${m.email} ${m.designation ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [members, dept, status, q]);

  async function toggle(m: Profile) {
    try {
      await saveTeamMember(m.id, { ...pick(m), is_active: !m.is_active });
      toast.success(m.is_active ? "Team member deactivated." : "Team member activated.");
      refresh();
    } catch (e) { toast.error((e as Error).message); }
  }
  async function doDelete() {
    if (!deleting) return;
    try { await deleteTeamMember(deleting.id); toast.success("Team member deleted."); refresh(); }
    catch (e) { toast.error((e as Error).message, { duration: 8000 }); }
    finally { setDeleting(null); }
  }

  return (
    <div>
      <PageHeader title="Team Management" description={`${members.filter((m) => m.is_active).length} active of ${members.length} members`}
        action={isAdmin ? <Button onClick={() => setEditing(null)}><Plus className="mr-1 h-4 w-4" />Add Team Member</Button> : undefined} />
      <div className="mb-4 grid gap-2 md:grid-cols-3">
        <Input placeholder="Search name, email, designation…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Picker value={dept} onChange={setDept} options={[{ value: ALL, label: "All departments" }, ...DEPARTMENTS.map((d) => ({ value: d, label: d }))]} />
        <Picker value={status} onChange={setStatus} options={[{ value: ALL, label: "All statuses" }, { value: "true", label: "Active" }, { value: "false", label: "Inactive" }]} />
      </div>
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>{["Name", "Email", "Mobile", "Department", "Designation", "Reporting Manager", "Status", ""].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {isLoading && <tr><td className="px-4 py-6 text-muted-foreground" colSpan={8}>Loading…</td></tr>}
              {list.map((m) => (
                <tr key={m.id} className="border-b last:border-0">
                  <td className="px-4 py-3 font-medium">{m.full_name}</td>
                  <td className="px-4 py-3">{m.email || "—"}</td>
                  <td className="px-4 py-3">{m.mobile || "—"}</td>
                  <td className="px-4 py-3">{m.department ?? "—"}</td>
                  <td className="px-4 py-3">{m.designation ?? labelFor(m.team_role)}</td>
                  <td className="px-4 py-3">{nameOf(m.manager_id)}</td>
                  <td className="px-4 py-3">
                    <span className={m.is_active ? "rounded-full bg-accent/15 px-2 py-0.5 text-xs text-accent" : "rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"}>
                      {m.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-2 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Member actions"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setViewing(m)}><Eye className="mr-2 h-4 w-4" />View Details</DropdownMenuItem>
                        {isAdmin && <>
                          <DropdownMenuItem onClick={() => setEditing(m)}><Pencil className="mr-2 h-4 w-4" />Edit</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => toggle(m)}><Power className="mr-2 h-4 w-4" />{m.is_active ? "Deactivate" : "Activate"}</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive" onClick={() => setDeleting(m)}><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>
                        </>}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {editing !== undefined && <MemberDialog member={editing} members={members} onClose={() => setEditing(undefined)} onSaved={refresh} />}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{viewing?.full_name}</DialogTitle></DialogHeader>
          {viewing && (
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {([["Email", viewing.email], ["Mobile", viewing.mobile], ["Department", viewing.department], ["Designation", viewing.designation],
                ["Access role", labelFor(viewing.team_role)], ["Reporting manager", nameOf(viewing.manager_id)],
                ["Status", viewing.is_active ? "Active" : "Inactive"], ["Login", viewing.user_id ? "Signed up" : "Invited — not signed up yet"],
                ["Added", new Date(viewing.created_at).toLocaleDateString("en-IN")]] as [string, string | null][]).map(([k, v]) => (
                <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd>{v || "—"}</dd></div>
              ))}
            </dl>
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete team member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {deleting?.full_name}? Members with leads, follow-ups or site visits can't be deleted — deactivate them instead.
            </AlertDialogDescription>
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

function pick(m: Profile) {
  return { full_name: m.full_name, email: m.email, mobile: m.mobile, department: m.department, designation: m.designation,
    team_role: m.team_role, is_active: m.is_active, manager_id: m.manager_id };
}

function MemberDialog({ member, members, onClose, onSaved }: { member: Profile | null; members: Profile[]; onClose: () => void; onSaved: () => void }) {
  const known = DESIGNATIONS.some((d) => d.value === member?.designation);
  const [f, setF] = useState({
    full_name: member?.full_name ?? "", email: member?.email ?? "", mobile: member?.mobile ?? "",
    department: member?.department ?? "Sales",
    designation: member ? (known ? member.designation! : "Other") : "Sales Executive",
    custom: member && !known ? member.designation ?? "" : "",
    manager_id: member?.manager_id ?? "", active: member ? String(member.is_active) : "true",
  });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (f.manager_id === member?.id) setF((s) => ({ ...s, manager_id: "" })); }, [f.manager_id, member?.id]);
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  async function save() {
    if (!f.full_name.trim()) { toast.error("Full name is required."); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) { toast.error("Please enter a valid email address."); return; }
    if (f.designation === "Other" && !f.custom.trim()) { toast.error("Please enter the custom designation."); return; }
    const role = DESIGNATIONS.find((d) => d.value === f.designation)!.role;
    setBusy(true);
    try {
      await saveTeamMember(member?.id ?? null, {
        full_name: f.full_name.trim(), email: f.email.trim().toLowerCase(), mobile: f.mobile.trim() || null,
        department: f.department, designation: f.designation === "Other" ? f.custom.trim() : f.designation,
        team_role: role, is_active: f.active === "true", manager_id: f.manager_id || null,
      });
      toast.success(member ? "Team member updated successfully." : "Team member added. They can sign up with this email to get access.");
      onSaved(); onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }

  const managers = members.filter((m) => m.is_active && m.id !== member?.id);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>{member ? "Edit Team Member" : "Add Team Member"}</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label>Full name *</Label><Input value={f.full_name} onChange={(e) => set("full_name")(e.target.value)} /></div>
          <div className="space-y-1"><Label>Email *</Label><Input type="email" value={f.email} onChange={(e) => set("email")(e.target.value)} /></div>
          <div className="space-y-1"><Label>Mobile</Label><Input value={f.mobile} onChange={(e) => set("mobile")(e.target.value)} /></div>
          <div className="space-y-1"><Label>Department</Label><Picker value={f.department} onChange={set("department")} options={DEPARTMENTS.map((d) => ({ value: d, label: d }))} /></div>
          <div className="space-y-1"><Label>Designation / Role</Label><Picker value={f.designation} onChange={set("designation")} options={DESIGNATIONS.map((d) => ({ value: d.value, label: d.value }))} /></div>
          {f.designation === "Other" && <div className="space-y-1"><Label>Custom designation *</Label><Input value={f.custom} onChange={(e) => set("custom")(e.target.value)} /></div>}
          <div className="space-y-1"><Label>Reporting manager</Label><Picker value={f.manager_id} onChange={set("manager_id")} placeholder="None" options={managers.map((m) => ({ value: m.id, label: `${m.full_name} · ${m.designation ?? labelFor(m.team_role)}` }))} /></div>
          <div className="space-y-1"><Label>Account status</Label><Picker value={f.active} onChange={set("active")} options={[{ value: "true", label: "Active" }, { value: "false", label: "Inactive" }]} /></div>
        </div>
        {!member && <p className="text-xs text-muted-foreground">No password is created here. The person signs up on the login page with this email and is linked to this record automatically.</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{member ? "Save Changes" : "Add Team Member"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
