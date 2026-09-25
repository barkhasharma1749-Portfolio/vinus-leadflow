import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { fetchActivities, fetchFollowUps, fetchLead, fetchSiteVisits } from "@/lib/crm/api";
import { formatBudget, labelFor } from "@/lib/crm/constants";
import { StatusBadge } from "@/components/crm/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/leads/$leadId")({
  head: () => ({
    meta: [
      { title: "Lead details — Vinus Consulting CRM" },
      { name: "description", content: "Lead profile, follow-ups, site visits and activity timeline." },
      { property: "og:title", content: "Lead details — Vinus Consulting CRM" },
      { property: "og:description", content: "Lead profile, follow-ups, site visits and activity timeline." },
    ],
  }),
  component: LeadDetailPage,
});

function LeadDetailPage() {
  const { leadId } = Route.useParams();
  const lead = useQuery({ queryKey: ["lead", leadId], queryFn: () => fetchLead(leadId) });
  const activities = useQuery({ queryKey: ["activities", leadId], queryFn: () => fetchActivities(leadId) });
  const followUps = useQuery({ queryKey: ["follow-ups", leadId], queryFn: () => fetchFollowUps(leadId) });
  const visits = useQuery({ queryKey: ["site-visits", leadId], queryFn: () => fetchSiteVisits(leadId) });

  if (lead.isLoading) return <p className="text-sm text-muted-foreground">Loading lead…</p>;
  if (lead.error || !lead.data)
    return <p className="text-sm text-muted-foreground">This lead doesn&apos;t exist or you don&apos;t have access to it.</p>;
  const l = lead.data;

  const info: [string, string][] = [
    ["Lead ID", l.lead_code],
    ["Mobile", l.mobile],
    ["WhatsApp", l.whatsapp ?? "—"],
    ["Email", l.email ?? "—"],
    ["City", l.city ?? "—"],
    ["Project", l.project?.name ?? "—"],
    ["Property type", labelFor(l.property_type)],
    ["Configuration", l.configuration ?? "—"],
    ["Budget", formatBudget(l.budget_min, l.budget_max)],
    ["Source", labelFor(l.source)],
    ["Campaign", l.campaign?.name ?? "—"],
    ["Assigned to", l.owner?.full_name ?? "Unassigned"],
  ];

  return (
    <div className="space-y-4">
      <Link to="/leads" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 size-4" /> Back to leads
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{l.full_name}</h1>
        <StatusBadge value={l.status} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle className="text-base">Overview</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {info.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <span className="text-muted-foreground">{k}</span>
                <span className="text-right font-medium">{v}</span>
              </div>
            ))}
            {l.requirement_notes && <p className="border-t border-border pt-2">{l.requirement_notes}</p>}
          </CardContent>
        </Card>
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle className="text-base">Follow-ups</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {(followUps.data ?? []).map((f) => (
                <div key={f.id} className="flex items-center justify-between rounded-md border border-border p-2">
                  <span>{labelFor(f.type)} · {new Date(f.due_at).toLocaleString()} · {f.notes ?? ""}</span>
                  <StatusBadge value={f.status} />
                </div>
              ))}
              {followUps.data?.length === 0 && <p className="text-muted-foreground">No follow-ups.</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Site visits</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {(visits.data ?? []).map((v) => (
                <div key={v.id} className="flex items-center justify-between rounded-md border border-border p-2">
                  <span>{v.project?.name ?? "Project TBD"} · {new Date(v.visit_at).toLocaleString()}</span>
                  <StatusBadge value={v.status} />
                </div>
              ))}
              {visits.data?.length === 0 && <p className="text-muted-foreground">No site visits.</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Activity timeline</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {(activities.data ?? []).map((a) => (
                <div key={a.id} className="border-l-2 border-primary/40 pl-3">
                  <p className="font-medium">{a.title}</p>
                  {a.body && <p className="text-muted-foreground">{a.body}</p>}
                  <p className="text-xs text-muted-foreground">
                    {new Date(a.created_at).toLocaleString()} · {a.actor?.full_name ?? "System"}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
