import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus } from "lucide-react";
import { fetchLeads, fetchProfiles, fetchProjects } from "@/lib/crm/api";
import { LEAD_SOURCES, LEAD_STATUSES, formatBudget, labelFor } from "@/lib/crm/constants";
import { StatusBadge } from "@/components/crm/status-badge";
import { PageHeader } from "@/components/crm/app-shell";
import { LeadFormDialog, Picker } from "@/components/crm/lead-form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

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
  const [dialogOpen, setDialogOpen] = useState(false);
  const [term, setTerm] = useState(search.q ?? "");

  const { data: leads = [], isLoading } = useQuery({
    queryKey: ["leads", search],
    queryFn: () =>
      fetchLeads({
        search: search.q,
        status: search.status,
        source: search.source,
        owner: search.owner,
        project: search.project,
      }),
  });
  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: fetchProfiles });
  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: fetchProjects });

  const update = (key: keyof LeadSearch) => (value: string) =>
    navigate({ search: (prev: LeadSearch) => ({ ...prev, [key]: value || undefined }) });

  return (
    <div>
      <PageHeader
        title="Leads"
        description={`${leads.length} lead${leads.length === 1 ? "" : "s"} matching your view.`}
        action={
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="mr-2 size-4" /> Add lead
          </Button>
        }
      />

      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              update("q")(term);
            }}
          >
            <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search name, mobile, code" />
          </form>
          <Picker
            value={search.status ?? ""}
            onChange={update("status")}
            placeholder="All statuses"
            options={LEAD_STATUSES.map((s) => ({ value: s.value, label: s.label }))}
          />
          <Picker
            value={search.source ?? ""}
            onChange={update("source")}
            placeholder="All sources"
            options={LEAD_SOURCES.map((s) => ({ value: s.value, label: s.label }))}
          />
          <Picker
            value={search.owner ?? ""}
            onChange={update("owner")}
            placeholder="All owners"
            options={profiles.map((p) => ({ value: p.id, label: p.full_name }))}
          />
          <Picker
            value={search.project ?? ""}
            onChange={update("project")}
            placeholder="All projects"
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
          />
        </div>
      </Card>

      <Card className="overflow-x-auto p-0">
        <Table>
          <TableHeader>
            <TableRow>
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
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={13}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading && leads.length === 0 && (
              <TableRow>
                <TableCell colSpan={13} className="py-10 text-center text-sm text-muted-foreground">
                  No leads match these filters.
                </TableCell>
              </TableRow>
            )}
            {leads.map((lead) => (
              <TableRow key={lead.id} className="cursor-pointer">
                <TableCell className="font-mono text-xs">
                  <Link to="/leads/$leadId" params={{ leadId: lead.id }} className="text-primary hover:underline">
                    {lead.lead_code}
                  </Link>
                </TableCell>
                <TableCell className="font-medium">
                  <Link to="/leads/$leadId" params={{ leadId: lead.id }} className="hover:underline">
                    {lead.full_name}
                  </Link>
                </TableCell>
                <TableCell className="whitespace-nowrap">{lead.mobile}</TableCell>
                <TableCell>{lead.city ?? "—"}</TableCell>
                <TableCell>{lead.project?.name ?? "—"}</TableCell>
                <TableCell>{lead.configuration ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap">{formatBudget(lead.budget_min, lead.budget_max)}</TableCell>
                <TableCell>{labelFor(lead.source)}</TableCell>
                <TableCell><StatusBadge value={lead.status} /></TableCell>
                <TableCell>{lead.owner?.full_name ?? "Unassigned"}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {lead.last_contacted_at ? new Date(lead.last_contacted_at).toLocaleDateString() : "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {lead.next_follow_up_at ? new Date(lead.next_follow_up_at).toLocaleDateString() : "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap">{new Date(lead.created_at).toLocaleDateString()}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <LeadFormDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
