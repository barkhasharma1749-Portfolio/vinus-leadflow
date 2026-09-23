import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, Clock, User, Phone, CheckCircle2 } from "lucide-react";

import { fetchFollowUps } from "@/lib/crm/api";

export const Route = createFileRoute("/_authenticated/follow-ups")({
  component: FollowUpsPage,
});

function FollowUpsPage() {
  const {
    data: followUps = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["follow-ups"],
    queryFn: () => fetchFollowUps(),
  });

  const today = new Date().toDateString();

  const todayFollowUps = followUps.filter(
    (item) => new Date(item.due_at).toDateString() === today,
  );

  const upcomingFollowUps = followUps.filter(
    (item) =>
      new Date(item.due_at) > new Date() &&
      item.status !== "completed",
  );

  const overdueFollowUps = followUps.filter(
    (item) =>
      new Date(item.due_at) < new Date() &&
      item.status !== "completed",
  );

  const completedFollowUps = followUps.filter(
    (item) => item.status === "completed",
  );

  if (isLoading) {
    return (
      <div className="p-8">
        <h1 className="text-3xl font-semibold">Follow-ups</h1>
        <p className="mt-2 text-muted-foreground">
          Loading follow-ups...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <h1 className="text-3xl font-semibold">Follow-ups</h1>
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
          Unable to load follow-ups.
          <div className="mt-1 text-sm">
            {error instanceof Error ? error.message : "Unknown error"}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 md:p-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Follow-ups
        </h1>
        <p className="mt-1 text-muted-foreground">
          Manage and track your lead follow-ups.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          title="Today"
          value={todayFollowUps.length}
          icon={<CalendarCheck className="h-5 w-5" />}
        />

        <SummaryCard
          title="Upcoming"
          value={upcomingFollowUps.length}
          icon={<Clock className="h-5 w-5" />}
        />

        <SummaryCard
          title="Overdue"
          value={overdueFollowUps.length}
          icon={<Phone className="h-5 w-5" />}
        />

        <SummaryCard
          title="Completed"
          value={completedFollowUps.length}
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
      </div>

      {/* Follow-ups table */}
      <div className="overflow-hidden rounded-xl border bg-background shadow-sm">
        <div className="border-b px-5 py-4">
          <h2 className="font-semibold">All Follow-ups</h2>
          <p className="text-sm text-muted-foreground">
            {followUps.length} follow-up{followUps.length === 1 ? "" : "s"}
          </p>
        </div>

        {followUps.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">
            No follow-ups found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30 text-left">
                  <th className="px-5 py-3 font-medium">Lead</th>
                  <th className="px-5 py-3 font-medium">Mobile</th>
                  <th className="px-5 py-3 font-medium">Assigned To</th>
                  <th className="px-5 py-3 font-medium">Date & Time</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Notes</th>
                </tr>
              </thead>

              <tbody>
                {followUps.map((item) => {
                  const dueDate = new Date(item.due_at);
                  const isOverdue =
                    dueDate < new Date() && item.status !== "completed";

                  return (
                    <tr
                      key={item.id}
                      className="border-b last:border-0 hover:bg-muted/20"
                    >
                      <td className="px-5 py-4">
                        <div className="font-medium">
                          {item.lead?.full_name ?? "Unknown Lead"}
                        </div>

                        {item.lead?.lead_code && (
                          <div className="text-xs text-muted-foreground">
                            {item.lead.lead_code}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        {item.lead?.mobile ?? "—"}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          {item.assignee?.full_name ?? "Unassigned"}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div>
                          {dueDate.toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </div>

                        <div className="text-xs text-muted-foreground">
                          {dueDate.toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                            item.status === "completed"
                              ? "bg-green-100 text-green-700"
                              : isOverdue
                                ? "bg-red-100 text-red-700"
                                : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          {item.status === "completed"
                            ? "Completed"
                            : isOverdue
                              ? "Overdue"
                              : "Pending"}
                        </span>
                      </td>

                      <td className="max-w-xs px-5 py-4 text-muted-foreground">
                        {item.notes || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-background p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-2 text-3xl font-semibold">{value}</p>
        </div>

        <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
          {icon}
        </div>
      </div>
    </div>
  );
}
