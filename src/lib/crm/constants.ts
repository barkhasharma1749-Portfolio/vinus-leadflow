import type { Database } from "@/integrations/supabase/types";

export type LeadStatus = Database["public"]["Enums"]["lead_status"];
export type LeadSource = Database["public"]["Enums"]["lead_source"];
export type PropertyType = Database["public"]["Enums"]["property_type"];
export type ProjectStatus = Database["public"]["Enums"]["project_status"];
export type FollowupType = Database["public"]["Enums"]["followup_type"];
export type FollowupStatus = Database["public"]["Enums"]["followup_status"];
export type VisitStatus = Database["public"]["Enums"]["visit_status"];
export type AppRole = Database["public"]["Enums"]["app_role"];

export const LEAD_STATUSES: { value: LeadStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "qualified", label: "Qualified" },
  { value: "interested", label: "Interested" },
  { value: "site_visit_planned", label: "Site Visit Planned" },
  { value: "site_visit_done", label: "Site Visit Done" },
  { value: "negotiation", label: "Negotiation" },
  { value: "booking", label: "Booking" },
  { value: "closed_won", label: "Closed Won" },
  { value: "lost", label: "Lost" },
  { value: "not_interested", label: "Not Interested" },
  { value: "wrong_number", label: "Wrong Number" },
  { value: "duplicate", label: "Duplicate" },
  { value: "future_requirement", label: "Future Requirement" },
];

export const LEAD_SOURCES: { value: LeadSource; label: string }[] = [
  { value: "meta_ads", label: "Meta Ads" },
  { value: "google_ads", label: "Google Ads" },
  { value: "website", label: "Website" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "organic", label: "Organic" },
  { value: "referral", label: "Referral" },
  { value: "property_portal", label: "Property Portal" },
  { value: "walk_in", label: "Walk-in" },
  { value: "calling", label: "Calling" },
  { value: "other", label: "Other" },
];

export const PROPERTY_TYPES: { value: PropertyType; label: string }[] = [
  { value: "residential", label: "Residential" },
  { value: "commercial", label: "Commercial" },
  { value: "plots", label: "Plots" },
  { value: "farmhouse", label: "Farmhouse" },
  { value: "investment", label: "Investment" },
];

export const PROJECT_STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: "upcoming", label: "Upcoming" },
  { value: "under_construction", label: "Under Construction" },
  { value: "ready_to_move", label: "Ready to Move" },
  { value: "completed", label: "Completed" },
  { value: "active", label: "Active" },
  { value: "sold_out", label: "Sold Out" },
  { value: "on_hold", label: "On Hold" },
  { value: "inactive", label: "Inactive" },
];

export const FOLLOWUP_TYPES: { value: FollowupType; label: string }[] = [
  { value: "call", label: "Call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Meeting" },
  { value: "site_visit", label: "Site Visit" },
  { value: "other", label: "Other" },
];

export const FOLLOWUP_STATUSES: { value: FollowupStatus; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
  { value: "missed", label: "Missed" },
  { value: "rescheduled", label: "Rescheduled" },
];

export const VISIT_STATUSES: { value: VisitStatus; label: string }[] = [
  { value: "planned", label: "Planned" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "rescheduled", label: "Rescheduled" },
  { value: "no_show", label: "No Show" },
];

export const APP_ROLES: { value: AppRole; label: string }[] = [
  { value: "admin", label: "Admin" },
  { value: "director", label: "Director" },
  { value: "sales_manager", label: "Sales Manager" },
  { value: "sales_executive", label: "Sales Executive" },
  { value: "hr", label: "HR" },
  { value: "marketing", label: "Marketing" },
];

export const DEPARTMENTS = ["Sales", "Marketing", "HR", "Management", "Operations", "Customer Support", "Other"];

/** Designation → access role. Access is enforced by the role + per-user permissions in the database. */
export const DESIGNATIONS: { value: string; role: AppRole }[] = [
  { value: "Director", role: "director" },
  { value: "Sales Manager", role: "sales_manager" },
  { value: "Sales Executive", role: "sales_executive" },
  { value: "Marketing Manager", role: "marketing" },
  { value: "Marketing Executive", role: "marketing" },
  { value: "HR Manager", role: "hr" },
  { value: "HR Executive", role: "hr" },
  { value: "CRM Administrator", role: "admin" },
  { value: "Other", role: "sales_executive" },
];

export const PIPELINE_STAGES: { value: LeadStatus; label: string }[] = [
  { value: "new", label: "New Lead" },
  { value: "contacted", label: "Contacted" },
  { value: "qualified", label: "Qualified" },
  { value: "interested", label: "Interested" },
  { value: "site_visit_planned", label: "Site Visit" },
  { value: "negotiation", label: "Negotiation" },
  { value: "booking", label: "Booking" },
  { value: "closed_won", label: "Closed Won" },
  { value: "lost", label: "Lost" },
];

const LABEL_MAP = new Map<string, string>(
  [
    ...LEAD_STATUSES,
    ...LEAD_SOURCES,
    ...PROPERTY_TYPES,
    ...PROJECT_STATUSES,
    ...FOLLOWUP_TYPES,
    ...FOLLOWUP_STATUSES,
    ...VISIT_STATUSES,
    ...APP_ROLES,
  ].map((item) => [item.value as string, item.label]),
);

export function labelFor(value: string | null | undefined): string {
  if (!value) return "—";
  return LABEL_MAP.get(value) ?? value.replace(/_/g, " ");
}

type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "accent";

const TONES: Record<string, Tone> = {
  new: "info",
  contacted: "info",
  qualified: "accent",
  interested: "accent",
  site_visit_planned: "warning",
  site_visit_done: "warning",
  negotiation: "warning",
  booking: "success",
  closed_won: "success",
  lost: "danger",
  not_interested: "danger",
  wrong_number: "neutral",
  duplicate: "neutral",
  future_requirement: "neutral",
  pending: "warning",
  completed: "success",
  missed: "danger",
  rescheduled: "info",
  planned: "info",
  confirmed: "accent",
  cancelled: "danger",
  no_show: "danger",
  ready_to_move: "success",
  under_construction: "warning",
  upcoming: "info",
  sold_out: "neutral",
  on_hold: "neutral",
};

export const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground border-border",
  info: "bg-primary/10 text-primary border-primary/20",
  accent: "bg-accent/10 text-accent border-accent/25",
  success: "bg-accent/15 text-accent border-accent/30",
  warning: "bg-chart-4/15 text-chart-4 border-chart-4/30",
  danger: "bg-destructive/10 text-destructive border-destructive/20",
};

export function toneFor(value: string | null | undefined): Tone {
  if (!value) return "neutral";
  return TONES[value] ?? "neutral";
}

export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
  return `₹${value.toLocaleString("en-IN")}`;
}

export function formatBudget(min: number | null, max: number | null): string {
  if (!min && !max) return "—";
  if (min && max) return `${formatCurrency(min)} – ${formatCurrency(max)}`;
  return formatCurrency(min ?? max);
}
