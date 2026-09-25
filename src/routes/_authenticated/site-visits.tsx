import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchSiteVisits } from "@/lib/crm/api";
import { StatusBadge } from "@/components/crm/status-badge";
import { PageHeader } from "@/components/crm/app-shell";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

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

function SiteVisitsPage() {
  const { data = [], isLoading } = useQuery({ queryKey: ["site-visits"], queryFn: () => fetchSiteVisits() });
  return (
    <div>
      <PageHeader title="Site Visits" description={`${data.length} visits`} />
      <Card className="overflow-x-auto p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Lead</TableHead><TableHead>Mobile</TableHead><TableHead>Project</TableHead>
              <TableHead>Date & time</TableHead><TableHead>Salesperson</TableHead><TableHead>Pickup</TableHead>
              <TableHead>Status</TableHead><TableHead>Feedback</TableHead><TableHead>Next action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={9}>Loading…</TableCell></TableRow>}
            {data.map((v) => (
              <TableRow key={v.id}>
                <TableCell className="font-medium">
                  {v.lead ? <Link to="/leads/$leadId" params={{ leadId: v.lead.id }} className="hover:underline">{v.lead.full_name}</Link> : "—"}
                </TableCell>
                <TableCell>{v.lead?.mobile ?? "—"}</TableCell>
                <TableCell>{v.project?.name ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap">{new Date(v.visit_at).toLocaleString()}</TableCell>
                <TableCell>{v.salesperson?.full_name ?? "—"}</TableCell>
                <TableCell>{v.pickup_required ? "Yes" : "No"}</TableCell>
                <TableCell><StatusBadge value={v.status} /></TableCell>
                <TableCell className="max-w-xs">{v.feedback ?? "—"}</TableCell>
                <TableCell className="max-w-xs">{v.next_action ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
