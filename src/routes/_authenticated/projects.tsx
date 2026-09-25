import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchProjects } from "@/lib/crm/api";
import { formatBudget, labelFor } from "@/lib/crm/constants";
import { StatusBadge } from "@/components/crm/status-badge";
import { PageHeader } from "@/components/crm/app-shell";
import { Card, CardContent } from "@/components/ui/card";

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

function ProjectsPage() {
  const { data = [], isLoading } = useQuery({ queryKey: ["projects"], queryFn: fetchProjects });
  return (
    <div>
      <PageHeader title="Projects" description={`${data.length} projects`} />
      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.map((p) => (
          <Card key={p.id}>
            <CardContent className="space-y-2 p-5 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-base font-semibold">{p.name}</p>
                  <p className="text-muted-foreground">{p.developer} · {p.location}{p.sector ? `, ${p.sector}` : ""}</p>
                </div>
                <StatusBadge value={p.status} />
              </div>
              <p>{labelFor(p.property_type)} · {p.configuration ?? "—"}</p>
              <p className="font-medium">{formatBudget(p.price_min, p.price_max)}</p>
              <p className="text-muted-foreground">Area: {p.area ?? "—"} · Possession: {p.possession ?? "—"}</p>
              <p className="text-xs text-muted-foreground">RERA: {p.rera_number ?? "—"}</p>
              {p.description && <p className="text-muted-foreground">{p.description}</p>}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
