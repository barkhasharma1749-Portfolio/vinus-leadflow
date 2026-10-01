import * as XLSX from "xlsx";
import type { LeadRelated } from "./api";
import { formatBudget, labelFor } from "./constants";

const d = (v: string | null) => (v ? new Date(v).toLocaleString() : "");

export function leadsToRows(leads: LeadRelated[]) {
  return leads.map((l) => ({
    "Lead ID": l.lead_code,
    Name: l.full_name,
    Phone: l.mobile,
    WhatsApp: l.whatsapp ?? "",
    Email: l.email ?? "",
    Source: labelFor(l.source),
    Campaign: l.campaign?.name ?? "",
    Property: l.project?.name ?? "",
    "Property Type": l.property_type ? labelFor(l.property_type) : "",
    Configuration: l.configuration ?? "",
    Location: l.city ?? "",
    Budget: formatBudget(l.budget_min, l.budget_max),
    "Lead Status": labelFor(l.status),
    "Lead Stage": labelFor(l.status),
    "Assigned To": l.owner?.full_name ?? "",
    Requirement: l.requirement_notes ?? "",
    Notes: l.requirement_notes ?? "",
    "Last Contacted": d(l.last_contacted_at),
    "Follow-up Date": d(l.next_follow_up_at),
    "Created Date": d(l.created_at),
    "Updated Date": d(l.updated_at),
  }));
}

export function downloadRows(rows: Record<string, unknown>[], name: string, format: "csv" | "xlsx") {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Leads");
  XLSX.writeFile(wb, `${name}.${format}`, { bookType: format });
}
