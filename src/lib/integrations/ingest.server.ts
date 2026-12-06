// Server-only lead ingestion shared by all integration webhooks.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database, Json } from "@/integrations/supabase/types";
import { constantTimeEqual } from "@/lib/integrations/webhook-security";

export type Integration = Database["public"]["Tables"]["lead_integrations"]["Row"];
type Source = Database["public"]["Enums"]["lead_source"];

export type NormalizedLead = {
  name?: string | null; phone?: string | null; email?: string | null; city?: string | null;
  project?: string | null; configuration?: string | null; budget?: string | number | null;
  source?: string | null; campaign?: string | null; external_id?: string | null; submitted_at?: string | null;
  meta?: Record<string, unknown>;
};

const SOURCES: Source[] = ["meta_ads","google_ads","website","whatsapp","organic","referral","property_portal","walk_in","calling","other","facebook_ads","instagram_ads"];

export async function loadIntegration(token: string): Promise<Integration | null> {
  if (!/^[a-f0-9]{20,64}$/.test(token)) return null;
  const { data } = await supabaseAdmin.from("lead_integrations").select("*").eq("public_token", token).maybeSingle();
  return data;
}

export async function loadSecrets(id: string) {
  const { data } = await supabaseAdmin.from("integration_secrets").select("*").eq("integration_id", id).maybeSingle();
  return data;
}

export function safeEqual(a: string, b: string): boolean {
  return constantTimeEqual(a, b);
}

export async function readLimitedBody(request: Request, maxBytes = 1_048_576): Promise<Uint8Array> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) throw new Error("Request body is too large.");
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error("Request body is too large.");
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  return body;
}

function parseBudget(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return v;
  const s = String(v).toLowerCase().replace(/[,₹\s]/g, "");
  const n = parseFloat(s);
  if (isNaN(n)) return null;
  if (s.includes("cr")) return n * 1e7;
  if (s.includes("l")) return n * 1e5;
  if (s.includes("k")) return n * 1e3;
  return n;
}

export async function logEvent(row: Database["public"]["Tables"]["integration_events"]["Insert"]) {
  await supabaseAdmin.from("integration_events").insert(row);
}

const RETRY_FIELD_LIMITS = {
  name: 120,
  phone: 80,
  email: 320,
  city: 120,
  project: 160,
  configuration: 120,
  source: 40,
  campaign: 200,
  external_id: 200,
  submitted_at: 80,
} as const;

function safeRetryText(value: unknown, limit: number): string | null {
  return typeof value === "string" ? value.slice(0, limit) : null;
}

export function createMetaRetryPayload(value: unknown): Json | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const leadgenId = safeRetryText(row["leadgen_id"], 200);
  if (!leadgenId) return null;
  return {
    type: "meta_lead_v1",
    leadgen_id: leadgenId,
    page_id: safeRetryText(row["page_id"], 200),
    form_id: safeRetryText(row["form_id"], 200),
  };
}

function createNormalizedRetryPayload(lead: NormalizedLead): Json {
  const normalized: Record<string, string | number | null> = {};
  for (const [field, limit] of Object.entries(RETRY_FIELD_LIMITS)) {
    normalized[field] = safeRetryText(lead[field as keyof typeof RETRY_FIELD_LIMITS], limit);
  }
  normalized["budget"] = typeof lead.budget === "number" && Number.isFinite(lead.budget)
    ? lead.budget
    : safeRetryText(lead.budget, 80);
  return { type: "normalized_lead_v1", lead: normalized };
}

export function parseNormalizedRetryPayload(value: unknown): NormalizedLead | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const payload = value as Record<string, unknown>;
  const row = payload["lead"];
  if (payload["type"] !== "normalized_lead_v1" || !row || typeof row !== "object" || Array.isArray(row)) return null;
  const stored = row as Record<string, unknown>;
  const lead: NormalizedLead = {};
  for (const [field, limit] of Object.entries(RETRY_FIELD_LIMITS)) {
    const storedValue = stored[field];
    if (storedValue !== null && (typeof storedValue !== "string" || storedValue.length > limit)) return null;
    lead[field as keyof typeof RETRY_FIELD_LIMITS] = storedValue as string | null;
  }
  const budget = stored["budget"];
  if (budget !== null && !(typeof budget === "string" && budget.length <= 80) && !(typeof budget === "number" && Number.isFinite(budget))) return null;
  lead.budget = budget as string | number | null;
  return lead;
}

export function parseMetaRetryPayload(value: unknown): { leadgenId: string; pageId: string | null } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const leadgenId = row["leadgen_id"];
  const pageId = row["page_id"];
  if (row["type"] !== "meta_lead_v1" || typeof leadgenId !== "string" || !leadgenId || leadgenId.length > 200) return null;
  if (pageId !== null && pageId !== undefined && (typeof pageId !== "string" || pageId.length > 200)) return null;
  return { leadgenId, pageId: typeof pageId === "string" ? pageId : null };
}

export async function markError(integration: Integration, error: string) {
  await supabaseAdmin.from("lead_integrations").update({ last_error: error.slice(0, 500), last_error_at: new Date().toISOString(),
    ...(integration.status === "connected" ? {} : { status: "error" }) }).eq("id", integration.id);
}

/** Create a CRM lead. Returns status for logging. Never throws for validation problems. */
export async function ingestLead(integration: Integration, lead: NormalizedLead):
  Promise<{ status: "success" | "duplicate" | "failed"; leadId?: string; error?: string; externalId: string | null }> {
  const digits = (lead.phone ?? "").replace(/\D/g, "");
  const mobile = digits.length > 10 ? digits.slice(-10) : digits;
  const name = (lead.name ?? "").trim() || (lead.email ?? "").split("@")[0] || "";
  const day = (lead.submitted_at ? new Date(lead.submitted_at) : new Date()).toISOString().slice(0, 10);
  const externalId = lead.external_id?.toString().trim() || (mobile || lead.email ? `auto:${mobile}|${(lead.email ?? "").toLowerCase()}|${day}` : null);

  if (!integration.enabled) return { status: "failed", error: "Integration is disabled", externalId };
  if (mobile.length < 10) return { status: "failed", error: "Missing or invalid phone number", externalId };
  if (!name) return { status: "failed", error: "Missing name", externalId };

  if (externalId) {
    const { data: dup } = await supabaseAdmin.from("leads").select("id").eq("external_provider", integration.provider).eq("external_ref", externalId).maybeSingle();
    if (dup) return { status: "duplicate", leadId: dup.id, externalId };
    // Backward compatibility for leads created before provider-wide deduplication.
    const { data: legacyDup } = await supabaseAdmin.from("leads").select("id").eq("integration_id", integration.id).eq("external_ref", externalId).maybeSingle();
    if (legacyDup) return { status: "duplicate", leadId: legacyDup.id, externalId };
  }

  let projectId = integration.project_id;
  if (!projectId && lead.project) {
    const { data } = await supabaseAdmin.from("projects").select("id").ilike("name", lead.project.trim()).limit(2);
    if (data?.length === 1) projectId = data[0]!.id;
  }
  let campaignId: string | null = null;
  if (lead.campaign) {
    const { data } = await supabaseAdmin.from("campaigns").select("id").ilike("name", String(lead.campaign).trim()).limit(2);
    if (data?.length === 1) campaignId = data[0]!.id;
  }
  let ownerId: string | null = null;
  if (integration.default_owner_id) {
    const { data } = await supabaseAdmin.from("profiles").select("id").eq("id", integration.default_owner_id).eq("is_active", true).maybeSingle();
    ownerId = data?.id ?? null;
  }
  const { data: same } = await supabaseAdmin.from("leads").select("id").ilike("mobile", `%${mobile}`).order("created_at").limit(1);
  const src = (lead.source && SOURCES.includes(lead.source as Source) ? lead.source : integration.source) as Source;
  const budget = parseBudget(lead.budget);

  const { data: created, error } = await supabaseAdmin.from("leads").insert({
    full_name: name.slice(0, 120), mobile, whatsapp: mobile, email: lead.email?.trim() || null, city: lead.city?.trim() || null,
    project_id: projectId, configuration: lead.configuration?.trim() || null, budget_max: budget,
    source: SOURCES.includes(src) ? src : "other", campaign_id: campaignId, owner_id: ownerId, status: "new",
    external_ref: externalId, external_provider: integration.provider, integration_id: integration.id, possible_duplicate_of: same?.[0]?.id ?? null,
    raw_payload: { integration: integration.name, campaign: lead.campaign ?? null, ...(lead.meta ?? {}) } as never,
    ...(lead.submitted_at && !isNaN(Date.parse(lead.submitted_at)) ? { created_at: new Date(lead.submitted_at).toISOString() } : {}),
  }).select("id").single();
  if (error) {
    if (error.code === "23505" && externalId) {
      const { data: existing } = await supabaseAdmin.from("leads").select("id").eq("external_provider", integration.provider).eq("external_ref", externalId).maybeSingle();
      return { status: "duplicate", ...(existing?.id ? { leadId: existing.id } : {}), externalId };
    }
    return { status: "failed", error: error.message, externalId };
  }
  await supabaseAdmin.from("lead_activities").insert({ lead_id: created.id, type: "created",
    title: `Lead received from ${integration.name}`, body: same?.[0] ? "Possible duplicate: same mobile as an existing lead." : null });
  await supabaseAdmin.from("lead_integrations").update({ status: "connected", last_success_at: new Date().toISOString() }).eq("id", integration.id);
  return { status: "success", leadId: created.id, externalId };
}

/** Run ingestion and write a log row. Payload is only kept for failed events (needed for retry). */
export async function processAndLog(integration: Integration, lead: NormalizedLead, retryPayload: unknown) {
  const r = await ingestLead(integration, lead);
  await logEvent({ integration_id: integration.id, provider: integration.provider, external_id: r.externalId, status: r.status,
    error: r.error ?? null, lead_id: r.leadId ?? null,
    payload: r.status === "failed" ? (integration.provider === "meta" ? createMetaRetryPayload(retryPayload) : createNormalizedRetryPayload(lead)) : null });
  if (r.status === "failed") await markError(integration, r.error ?? "Failed");
  if (r.status === "success" || r.status === "duplicate") {
    await supabaseAdmin.from("lead_integrations").update({ status: "connected", last_success_at: new Date().toISOString(), last_error: null, last_error_at: null }).eq("id", integration.id);
  }
  return r;
}

// ---------- provider parsers ----------
const pick = (obj: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);

const ALIASES: Record<string, string[]> = {
  name: ["name", "full_name", "fullname", "your-name", "first_name"], phone: ["phone", "mobile", "phone_number", "contact", "your-phone", "tel"],
  email: ["email", "your-email", "email_address"], city: ["city", "location"], project: ["project", "property", "project_name"],
  configuration: ["configuration", "bhk", "unit_type"], budget: ["budget", "price"], source: ["source"], campaign: ["campaign", "utm_campaign", "campaign_name"],
  external_id: ["external_id", "lead_id", "id"], submitted_at: ["submitted_at", "created_at", "date", "timestamp"],
};

export function parseGeneric(payload: unknown, mapping: Record<string, string>): NormalizedLead {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("Webhook body must be a JSON object or form submission.");
  const out: Record<string, unknown> = {};
  for (const field of Object.keys(ALIASES)) {
    const key = mapping[field];
    let v = key ? pick(payload, key) : undefined;
    if (v == null) for (const a of ALIASES[field]!) { v = pick(payload, a); if (v != null) break; }
    if (field === "name" && v == null) {
      const f = pick(payload, "first_name"), l = pick(payload, "last_name");
      if (f || l) v = `${f ?? ""} ${l ?? ""}`.trim();
    }
    out[field] = v == null ? null : String(v);
  }
  return out as NormalizedLead;
}

type GoogleCol = { column_id?: string; column_name?: string; string_value?: string };
export function parseGoogle(p: Record<string, unknown>): NormalizedLead {
  const cols = (p["user_column_data"] as GoogleCol[] | undefined) ?? [];
  const get = (...ids: string[]) => cols.find((c) => ids.includes(c.column_id ?? ""))?.string_value ?? null;
  const first = get("FIRST_NAME"), last = get("LAST_NAME");
  return {
    name: get("FULL_NAME") ?? ([first, last].filter(Boolean).join(" ") || null), phone: get("PHONE_NUMBER", "WORK_PHONE"),
    email: get("EMAIL", "WORK_EMAIL"), city: get("CITY"), external_id: (p["lead_id"] as string) ?? null,
    campaign: p["campaign_id"] ? String(p["campaign_id"]) : null, source: "google_ads",
    submitted_at: (p["lead_submit_time"] as string) ?? null,
    meta: { google_campaign_id: p["campaign_id"] ?? null, google_form_id: p["form_id"] ?? null, google_adgroup_id: p["adgroup_id"] ?? null, gclid: p["gcl_id"] ?? null },
  };
}

export async function fetchMetaLead(leadgenId: string, pageToken: string): Promise<NormalizedLead> {
  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(leadgenId)}?fields=field_data,created_time,ad_id,ad_name,form_id,campaign_id,campaign_name,platform&access_token=${encodeURIComponent(pageToken)}`;
  const res = await fetch(url);
  const body = (await res.json()) as Record<string, unknown>;
  if (!res.ok) throw new Error(`Meta lead lookup failed (${res.status}).`);
  const fd = (body["field_data"] as { name: string; values: string[] }[]) ?? [];
  const get = (...n: string[]) => fd.find((f) => n.includes(f.name.toLowerCase()))?.values?.[0] ?? null;
  return {
    name: get("full_name", "name") ?? ([get("first_name"), get("last_name")].filter(Boolean).join(" ") || null),
    phone: get("phone_number", "phone", "mobile"), email: get("email"), city: get("city"),
    configuration: get("configuration", "bhk"), budget: get("budget"), external_id: leadgenId,
    campaign: (body["campaign_name"] as string) ?? null, submitted_at: (body["created_time"] as string) ?? null,
    source: body["platform"] === "ig" ? "instagram_ads" : "facebook_ads",
    meta: { meta_ad_id: body["ad_id"] ?? null, meta_ad_name: body["ad_name"] ?? null, meta_form_id: body["form_id"] ?? null, meta_campaign_id: body["campaign_id"] ?? null },
  };
}

/** Authenticated test request: verifies the endpoint and key without creating a lead. */
export async function markTestOk(integration: Integration, externalId: string | null) {
  await logEvent({ integration_id: integration.id, provider: integration.provider, status: "test", error: "Test request received (no lead created)", external_id: externalId });
  await supabaseAdmin.from("lead_integrations").update({ status: "connected", last_success_at: new Date().toISOString(), last_error: null, last_error_at: null }).eq("id", integration.id);
}
