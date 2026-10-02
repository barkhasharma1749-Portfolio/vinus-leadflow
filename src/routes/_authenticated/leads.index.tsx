import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Download, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { deleteLeads, fetchLeads, fetchMyPermissions, fetchProfiles, fetchProjects, type LeadRelated } from "@/lib/crm/api";
import { LEAD_SOURCES, LEAD_STATUSES, formatBudget, labelFor } from "@/lib/crm/constants";
import { downloadRows, leadsToRows } from "@/lib/crm/lead-export";
import { StatusBadge } from "@/components/crm/status-badge";
import { PageHeader } from "@/components/crm/app-shell";
import { LeadFormDialog, Picker } from "@/components/crm/lead-form-dialog";
import { LeadImportDialog } from "@/components/crm/lead-import-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type LeadSearch = {
  q?: string | undefined;
  status?: string | undefined;
  source?: string | undefined;
  owner?: string | undefined;
  project?: string | undefined;
};

export const Route = createFileRoute("/_authenticated/leads/")({
  validateSearch: (search: Record<string, unknown>): LeadSearch => ({
    q: typeof search['q'] === "string" && search['q'] ? search['q'] : undefined,
    status: typeof search['status'] === "string" && search['status'] ? search['status'] : undefined,
    source: typeof search['source'] === "string" && search['source'] ? search['source'] : undefined,
    owner: typeof search['owner'] === "string" && search['owner'] ? search['owner'] : undefined,
    project: typeof search['project'] === "string" && search['project'] ? search['project'] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Leads — Vinus Consulting CRM" },
      { name: "description", content: "Search, filter and manage every real estate enquiry." },
      { property: "og:title", content: "Leads — Vinus Consulting CRM" },
      { property: "og:description", content: "Search, filter and manage every real estate enquiry." },
    ],
  }),
  component: LeadsPage,
});

function LeadsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/leads/" });
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LeadRelated | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [term, setTerm] = useState(search.q ?? "");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<{ ids: string[]; bulk: boolean } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { data: leads = [], isLoading, error } = useQuery({
    queryKey: ["leads", search],
    queryFn: () =>
      fetchLeads({ search: search.q, status: search.status, source: search.source, owner: search.owner, project: search.project }),
  });
  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: fetchProfiles });
  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: fetchProjects });
  const { data: perms } = useQuery({ queryKey: ["my-permissions"], queryFn: fetchMyPermissions });

  const update = (key: keyof LeadSearch) => (value: string) => {
    setSelected(new Set());
    navigate({ search: (prev: LeadSearch) => ({ ...prev, [key]: value || undefined }) });
  };

  const allChecked = leads.length > 0 && leads.every((l) => selected.has(l.id));
  const toggle = (id: string) =>
    setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  async function doExport(scope: "all" | "filtered" | "selected", format: "csv" | "xlsx") {
    try {
      let rows: LeadRelated[];
      if (scope === "all") rows = await fetchLeads({});
      else if (scope === "filtered") rows = await fetchLeads({ search: search.q, status: search.status, source: search.source, owner: search.owner, project: search.project });
      else rows = (await fetchLeads({})).filter((l) => selected.has(l.id));
      if (!rows.length) { toast.error("No leads to export."); return; }
      downloadRows(leadsToRows(rows), `leads-${scope}-${new Date().toISOString().slice(0, 10)}`, format);
      toast.success(`Exported ${rows.length} lead${rows.length === 1 ? "" : "s"}.`);
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`);
    }
  }

  async function doDelete() {
    if (!confirm) return;
    setDeleting(true);
    try {
      const n = await deleteLeads(confirm.ids);
      if (n === 0) toast.error("Lead could not be deleted: you don't have delete access to these leads.");
      else if (n < confirm.ids.length) toast.warning(`${n} of ${confirm.ids.length} leads deleted. You don't have access to delete the rest.`);
      else toast.success(confirm.bulk ? `${n} leads deleted successfully.` : "Lead deleted successfully.");
      setSelected(new Set());
      qc.invalidateQueries();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDeleting(false);
      setConfirm(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Leads"
        description={`${leads.length} lead${leads.length === 1 ? "" : "s"} matching your view.`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => { setEditing(null); setDialogOpen(true); }}>
              <Plus className="mr-2 size-4" /> Add lead
            </Button>
            {perms?.canImport && (
              <Button variant="outline" onClick={() => setImportOpen(true)}>
                <Upload className="mr-2 size-4" /> Import Leads
              </Button>
            )}
            {perms?.canExport && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline"><Download className="mr-2 size-4" /> Export</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {(["all", "filtered", "selected"] as const).map((scope, i) => (
                    <div key={scope}>
                      {i > 0 && <DropdownMenuSeparator />}
                      <DropdownMenuLabel className="text-xs capitalize">
                        {scope === "all" ? "All leads" : scope === "filtered" ? "Filtered leads" : `Selected leads (${selected.size})`}
                      </DropdownMenuLabel>
                      <DropdownMenuItem disabled={scope === "selected" && !selected.size} onClick={() => doExport(scope, "xlsx")}>Excel (.xlsx)</DropdownMenuItem>
                      <DropdownMenuItem disabled={scope === "selected" && !selected.size} onClick={() => doExport(scope, "csv")}>CSV</DropdownMenuItem>
                    </div>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {perms?.canDelete && selected.size > 0 && (
              <Button variant="destructive" onClick={() => setConfirm({ ids: [...selected], bulk: true })}>
                <Trash2 className="mr-2 size-4" /> Delete Selected ({selected.size})
              </Button>
            )}
          </div>
        }
      />

      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-5">
          <form onSubmit={(e) => { e.preventDefault(); update("q")(term); }}>
            <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search name, mobile, code" />
          </form>
          <Picker value={search.status ?? ""} onChange={update("status")} placeholder="All statuses" options={LEAD_STATUSES.map((s) => ({ value: s.value, label: s.label }))} />
          <Picker value={search.source ?? ""} onChange={update("source")} placeholder="All sources" options={LEAD_SOURCES.map((s) => ({ value: s.value, label: s.label }))} />
          <Picker value={search.owner ?? ""} onChange={update("owner")} placeholder="All owners" options={profiles.map((p) => ({ value: p.id, label: p.full_name }))} />
          <Picker value={search.project ?? ""} onChange={update("project")} placeholder="All projects" options={projects.map((p) => ({ value: p.id, label: p.name }))} />
        </div>
      </Card>

      <Card className="overflow-x-auto p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox aria-label="Select all" checked={allChecked} onCheckedChange={(v) => setSelected(v ? new Set(leads.map((l) => l.id)) : new Set())} />
              </TableHead>
              <TableHead>Lead ID</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Mobile</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Configuration</TableHead>
              <TableHead>Budget</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Last contacted</TableHead>
              <TableHead>Next follow-up</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}><TableCell colSpan={15}><Skeleton className="h-5 w-full" /></TableCell></TableRow>
              ))}
            {error && (
              <TableRow><TableCell colSpan={15} className="py-10 text-center text-sm text-destructive">Leads could not be loaded: {(error as Error).message}</TableCell></TableRow>
            )}
            {!isLoading && !error && leads.length === 0 && (
              <TableRow><TableCell colSpan={15} className="py-10 text-center text-sm text-muted-foreground">No leads match these filters.</TableCell></TableRow>
            )}
            {leads.map((lead) => (
              <TableRow key={lead.id} data-state={selected.has(lead.id) ? "selected" : undefined}>
                <TableCell><Checkbox aria-label={`Select ${lead.full_name}`} checked={selected.has(lead.id)} onCheckedChange={() => toggle(lead.id)} /></TableCell>
                <TableCell className="font-mono text-xs">
                  <Link to="/leads/$leadId" params={{ leadId: lead.id }} className="text-primary hover:underline">{lead.lead_code}</Link>
                </TableCell>
                <TableCell className="font-medium">
                  <Link to="/leads/$leadId" params={{ leadId: lead.id }} className="hover:underline">{lead.full_name}</Link>
                </TableCell>
                <TableCell className="whitespace-nowrap">{lead.mobile}</TableCell>
                <TableCell>{lead.city ?? "—"}</TableCell>
                <TableCell>{lead.project?.name ?? "—"}</TableCell>
                <TableCell>{lead.configuration ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap">{formatBudget(lead.budget_min, lead.budget_max)}</TableCell>
                <TableCell>{labelFor(lead.source)}</TableCell>
                <TableCell><StatusBadge value={lead.status} /></TableCell>
                <TableCell>{lead.owner?.full_name ?? "Unassigned"}</TableCell>
                <TableCell className="whitespace-nowrap">{lead.last_contacted_at ? new Date(lead.last_contacted_at).toLocaleDateString() : "—"}</TableCell>
                <TableCell className="whitespace-nowrap">{lead.next_follow_up_at ? new Date(lead.next_follow_up_at).toLocaleDateString() : "—"}</TableCell>
                <TableCell className="whitespace-nowrap">{new Date(lead.created_at).toLocaleDateString()}</TableCell>
                <TableCell className="whitespace-nowrap text-right">
                  <Button size="icon" variant="ghost" aria-label="Edit lead" onClick={() => { setEditing(lead); setDialogOpen(true); }}>
                    <Pencil className="size-4" />
                  </Button>
                  {perms?.canDelete && (
                    <Button size="icon" variant="ghost" aria-label="Delete lead" className="text-destructive" onClick={() => setConfirm({ ids: [lead.id], bulk: false })}>
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <LeadFormDialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) setEditing(null); }} lead={editing} />
      <LeadImportDialog open={importOpen} onOpenChange={setImportOpen} canUpdate={!!perms?.canEdit} />

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.bulk ? "Delete selected leads" : "Delete lead"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.bulk
                ? `Are you sure you want to delete ${confirm.ids.length} selected lead${confirm.ids.length === 1 ? "" : "s"}? This action cannot be undone.`
                : "Are you sure you want to delete this lead? This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={deleting} onClick={(e) => { e.preventDefault(); doDelete(); }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
