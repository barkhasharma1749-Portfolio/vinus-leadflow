import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, Building2, CalendarCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vinus Consulting CRM — Real estate lead to closure" },
      {
        name: "description",
        content:
          "The in-house CRM for Vinus Consulting: manage real estate leads, follow-ups, site visits, projects and the sales pipeline in one place.",
      },
      { property: "og:title", content: "Vinus Consulting CRM — Real estate lead to closure" },
      {
        property: "og:description",
        content: "Manage leads, follow-ups, site visits, projects and the sales pipeline in one place.",
      },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: Users, title: "Lead management", text: "Capture, qualify and assign every enquiry with full history." },
  { icon: CalendarCheck, title: "Follow-ups & visits", text: "Never miss a call-back or a scheduled site visit." },
  { icon: Building2, title: "Project inventory", text: "Keep pricing, possession and RERA details in one place." },
  { icon: BarChart3, title: "Pipeline & insights", text: "Track every stage from first call to closed booking." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-accent/10">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground">
            V
          </div>
          <div>
            <p className="font-semibold">Vinus Consulting</p>
            <p className="text-xs text-muted-foreground">Real Estate CRM</p>
          </div>
        </div>
        <Button asChild>
          <Link to="/auth">Sign in</Link>
        </Button>
      </header>

      <section className="mx-auto max-w-4xl px-6 py-20 text-center">
        <p className="mb-3 text-sm font-medium uppercase tracking-widest text-primary">Internal platform</p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          From first enquiry to signed booking, in one place.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
          Lead → Contact → Qualification → Follow-up → Site Visit → Negotiation → Booking → Closed. Built for the
          Vinus Consulting sales team.
        </p>
        <div className="mt-8 flex justify-center">
          <Button size="lg" asChild>
            <Link to="/auth">
              Open the CRM <ArrowRight className="ml-2 size-4" />
            </Link>
          </Button>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-6 pb-24 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((feature) => (
          <div key={feature.title} className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <feature.icon className="size-5 text-primary" />
            <h2 className="mt-3 font-semibold">{feature.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{feature.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
