import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CalendarCheck, CheckCircle2, PhoneCall, Target, TrendingUp, UserPlus, Users, Trophy } from "lucide-react";
import { fetchFollowUps, fetchLeads, fetchSiteVisits } from "@/lib/crm/api";
import { labelFor } from "@/lib/crm/constants";
import { StatusBadge } from "@/components/crm/status-badge";
import { PageHeader } from "@/components/crm/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Vinus Consulting CRM" },
      { name: "description", content: "Lead, follow-up and site visit performance at a glance." },
      { property: "og:title", content: "Dashboard — Vinus Consulting CRM" },
      { property: "og:description", content: "Lead, follow-up and site visit performance at a glance." },
    ],
  }),
  component: DashboardPage,
});

const CHART_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
];

function isSameDay(a: string | null, b: Date) {
  return !!a && new Date(a).toDateString() === b.toDateString();
}

function DashboardPage() {
  const leadsQuery = useQuery({ queryKey: ["leads", {}], queryFn: () => fetchLeads() });
  const followUpsQuery = useQuery({ queryKey: ["follow-ups"], queryFn: () => fetchFollowUps() });
  const visitsQuery = useQuery({ queryKey: ["site-visits"], queryFn: () => fetchSiteVisits() });

  const leads = leadsQuery.data ?? [];
  const followUps = followUpsQuery.data ?? [];
  const visits = visitsQuery.data ?? [];
  const today = new Date();

  const qualifiedStatuses = ["qualified", "interested", "site_visit_planned", "site_visit_done", "negotiation"];
  const bookings = leads.filter((l) => l.status === "booking").length;
  const closed = leads.filter((l) => l.status === "closed_won").length;
  const conversion = leads.length ? ((closed / leads.length) * 100).toFixed(1) : "0.0";

  const kpis = [
    { label: "Total Leads", value: leads.length, icon: Users },
    { label: "New Leads", value: leads.filter((l) => l.status === "new").length, icon: UserPlus },
    {
      label: "Follow-ups Today",
      value: followUps.filter((f) => f.status === "pending" && isSameDay(f.due_at, today)).length,
      icon: PhoneCall,
    },
    {
      label: "Upcoming Site Visits",
      value: visits.filter((v) => new Date(v.visit_at) >= today && v.status !== "cancelled").length,
      icon: CalendarCheck,
    },
    { label: "Qualified Leads", value: leads.filter((l) => qualifiedStatuses.includes(l.status)).length, icon: Target },
    { label: "Bookings", value: bookings, icon: CheckCircle2 },
    { label: "Closed Leads", value: closed, icon: Trophy },
    { label: "Conversion Rate", value: `${conversion}%`, icon: TrendingUp },
  ];

  const bySource = Object.entries(
    leads.reduce<Record<string, number>>((acc, l) => {
      acc[l.source] = (acc[l.source] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([name, value]) => ({ name: labelFor(name), value }));

  const byStatus = Object.entries(
    leads.reduce<Record<string, number>>((acc, l) => {
      acc[l.status] = (acc[l.status] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([name, value]) => ({ name: labelFor(name), value }));

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - (5 - i), 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, name: d.toLocaleString("en-IN", { month: "short" }) };
  });
  const monthlyLeads = months.map((m) => ({
    name: m.name,
    leads: leads.filter((l) => {
      const d = new Date(l.created_at);
      return `${d.getFullYear()}-${d.getMonth()}` === m.key;
    }).length,
  }));
  const monthlyVisits = months.map((m) => ({
    name: m.name,
    visits: visits.filter((v) => {
      const d = new Date(v.visit_at);
      return `${d.getFullYear()}-${d.getMonth()}` === m.key;
    }).length,
  }));

  const recentLeads = leads.slice(0, 6);
  const todaysFollowUps = followUps.filter((f) => f.status === "pending" && isSameDay(f.due_at, today));
  const upcomingVisits = visits
    .filter((v) => new Date(v.visit_at) >= today && v.status !== "cancelled")
    .sort((a, b) => +new Date(a.visit_at) - +new Date(b.visit_at))
    .slice(0, 6);

  const loading = leadsQuery.isLoading || followUpsQuery.isLoading || visitsQuery.isLoading;

  return (
    <div>
      <PageHeader title="Dashboard" description="Live performance across the Vinus Consulting sales funnel." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-sm text-muted-foreground">{kpi.label}</p>
                {loading ? (
                  <Skeleton className="mt-2 h-8 w-16" />
                ) : (
                  <p className="mt-1 text-3xl font-semibold tracking-tight">{kpi.value}</p>
                )}
              </div>
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <kpi.icon className="size-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Leads by source</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bySource}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-25} textAnchor="end" height={60} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" fill="var(--color-chart-1)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Leads by status</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={byStatus} dataKey="value" nameKey="name" outerRadius={90} label={{ fontSize: 11 }}>
                  {byStatus.map((_, index) => (
                    <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Monthly leads</CardTitle></CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyLeads}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="leads" stroke="var(--color-chart-1)" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Site visits</CardTitle></CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyVisits}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="visits" fill="var(--color-chart-2)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Recent leads</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {recentLeads.map((lead) => (
              <Link
                key={lead.id}
                to="/leads/$leadId"
                params={{ leadId: lead.id }}
                className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 hover:bg-muted"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{lead.full_name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {lead.lead_code} · {lead.project?.name ?? "No project"} · {labelFor(lead.source)}
                  </p>
                </div>
                <StatusBadge value={lead.status} />
              </Link>
            ))}
            {!loading && recentLeads.length === 0 && <p className="text-sm text-muted-foreground">No leads yet.</p>}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Today&apos;s follow-ups</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {todaysFollowUps.slice(0, 5).map((f) => (
                <Link
                  key={f.id}
                  to="/leads/$leadId"
                  params={{ leadId: f.lead?.id ?? "" }}
                  className="block rounded-lg border border-border p-3 text-sm hover:bg-muted"
                >
                  <p className="font-medium">{f.lead?.full_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {labelFor(f.type)} ·{" "}
                    {new Date(f.due_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </Link>
              ))}
              {todaysFollowUps.length === 0 && <p className="text-sm text-muted-foreground">Nothing due today.</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Upcoming site visits</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {upcomingVisits.map((v) => (
                <Link
                  key={v.id}
                  to="/leads/$leadId"
                  params={{ leadId: v.lead?.id ?? "" }}
                  className="block rounded-lg border border-border p-3 text-sm hover:bg-muted"
                >
                  <p className="font-medium">{v.lead?.full_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {v.project?.name ?? "Project TBD"} · {new Date(v.visit_at).toLocaleString()}
                  </p>
                </Link>
              ))}
              {upcomingVisits.length === 0 && <p className="text-sm text-muted-foreground">No visits scheduled.</p>}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
