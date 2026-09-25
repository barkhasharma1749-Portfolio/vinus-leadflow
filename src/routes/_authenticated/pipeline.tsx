import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { changeLeadStatus, fetchCurrentProfile, fetchLeads, type Lead } from "@/lib/crm/api";
import { PIPELINE_STAGES, formatBudget, labelFor } from "@/lib/crm/constants";
import { PageHeader } from "@/components/crm/app-shell";

export const Route = createFileRoute("/_authenticated/pipeline")({
  head: () => ({
    meta: [
      { title: "Sales Pipeline — Vinus Consulting CRM" },
      { name: "description", content: "Drag leads between sales stages." },
      { property: "og:title", content: "Sales Pipeline — Vinus Consulting CRM" },
      { property: "og:description", content: "Drag leads between sales stages." },
    ],
  }),
  component: PipelinePage,
});

function PipelinePage() {
  const queryClient = useQueryClient();
  const { data: leads = [] } = useQuery({ queryKey: ["leads", {}], queryFn: () => fetchLeads() });
  const { data: me } = useQuery({ queryKey: ["current-profile"], queryFn: fetchCurrentProfile });

  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Lead["status"] }) => changeLeadStatus(id, status, me?.id),
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <PageHeader title="Sales Pipeline" description="Drag a card to another stage to update its status." />
      <div className="flex gap-3 overflow-x-auto pb-4">
        {PIPELINE_STAGES.map((stage) => {
          const cards = leads.filter((l) => l.status === stage.value);
          return (
            <div
              key={stage.value}
              className="w-64 shrink-0 rounded-xl border border-border bg-muted/40 p-2"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const id = e.dataTransfer.getData("text/plain");
                const lead = leads.find((l) => l.id === id);
                if (lead && lead.status !== stage.value) move.mutate({ id, status: stage.value });
              }}
            >
              <p className="mb-2 flex justify-between px-1 text-sm font-semibold">
                {stage.label} <span className="text-muted-foreground">{cards.length}</span>
              </p>
              <div className="space-y-2">
                {cards.map((l) => (
                  <div
                    key={l.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", l.id)}
                    className="cursor-grab rounded-lg border border-border bg-card p-3 text-xs shadow-sm"
                  >
                    <Link to="/leads/$leadId" params={{ leadId: l.id }} className="text-sm font-medium hover:underline">
                      {l.full_name}
                    </Link>
                    <p className="text-muted-foreground">{l.mobile}</p>
                    <p>{l.project?.name ?? "—"} · {formatBudget(l.budget_min, l.budget_max)}</p>
                    <p className="text-muted-foreground">{labelFor(l.source)} · {l.owner?.full_name ?? "Unassigned"}</p>
                    {l.next_follow_up_at && <p className="text-muted-foreground">Next: {new Date(l.next_follow_up_at).toLocaleDateString()}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
