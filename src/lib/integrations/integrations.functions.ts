import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";

type Integration = Database["public"]["Tables"]["lead_integrations"]["Row"];
type Settings = Pick<Database["public"]["Tables"]["user_settings"]["Row"], "timezone" | "date_format" | "followup_reminders">;

async function assertAdmin(supabase: { rpc: (fn: "is_admin_like") => PromiseLike<{ data: unknown }> }) {
  const { data } = await supabase.rpc("is_admin_like");
  if (data !== true) throw new Error("Only Admin or Director can manage lead integrations.");
}

function validId(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(id)) throw new Error("Invalid record id");
  return id;
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid request data");
  return value as Record<string, unknown>;
}

async function adminDb() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

async function ensureIntegration(provider: string, name: string, source: string) {
  const db = await adminDb();
  const { data: existing, error: selectError } = await db.from("lead_integrations").select("*").eq("provider", provider).maybeSingle();
  if (selectError) throw new Error("Unable to load provider settings.");
  if (existing) return existing as Integration;
  const { data, error } = await db.from("lead_integrations").insert({
    provider, name, source, enabled: true, status: "awaiting_configuration", field_mapping: {},
  }).select("*").single();
  if (error || !data) throw new Error("Unable to initialize provider settings.");
  return data as Integration;
}


export const getIntegrationSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase);
    const db = await adminDb();
    const seeds = [
      ["meta", "Facebook & Instagram Lead Ads", "meta_ads"],
      ["google_ads", "Google Ads Lead Forms", "google_ads"],
      ["website", "Website / WordPress Forms", "website"],
      ["automation", "Other CRM & Platforms", "other"],
    ] as const;
    const integrations: Integration[] = [];
    for (const [provider, name, source] of seeds) integrations.push(await ensureIntegration(provider, name, source));
    const { data: events, error } = await db.from("integration_events")
      .select("id,integration_id,provider,received_at,external_id,status,error,lead_id,retry_count")
      .order("received_at", { ascending: false }).limit(100);
    if (error) throw new Error("Unable to load integration logs.");
    const { data: projects } = await db.from("projects").select("id,name").order("name");
    const { data: team } = await db.from("profiles").select("id,full_name,is_active,email").order("full_name");
    const { data: ownProfile } = await context.supabase.rpc("get_my_profile");
    const profileId = (ownProfile as { id: string }[] | null)?.[0]?.id;
    const { data: ownSettings } = profileId ? await db.from("user_settings").select("timezone,date_format,followup_reminders").eq("profile_id", profileId).maybeSingle() : { data: null };
    return {
      integrations,
      events: events ?? [],
      projects: projects ?? [],
      team: (team ?? []).filter((m) => m.is_active),
      settings: (ownSettings ?? { timezone: "Asia/Kolkata", date_format: "DD MMM YYYY", followup_reminders: true }) as Settings,
      metaAppId: process.env["META_APP_ID"] ?? "",
      publicOrigin: process.env["APP_URL"] ?? "",
    };
  });

export const saveGeneralSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => object(input))
  .handler(async ({ data, context }) => {
    const value = object(data);
    const timezone = String(value["timezone"] ?? "");
    const dateFormat = String(value["date_format"] ?? "");
    const reminders = value["followup_reminders"];
    if (timezone.length > 100 || !["DD MMM YYYY", "DD/MM/YYYY", "MM/DD/YYYY"].includes(dateFormat) || typeof reminders !== "boolean") {
      throw new Error("Please check your settings and try again.");
    }
    try { new Intl.DateTimeFormat("en", { timeZone: timezone }); } catch { throw new Error("Choose a valid time zone."); }
    const { data: ownProfile } = await context.supabase.rpc("get_my_profile");
    const profileId = (ownProfile as { id: string }[] | null)?.[0]?.id;
    if (!profileId) throw new Error("Your team profile could not be found.");
    const db = await adminDb();
    const { error } = await context.supabase.from("user_settings").upsert({ profile_id: profileId, timezone, date_format: dateFormat, followup_reminders: reminders, updated_at: new Date().toISOString() });
    if (error) throw new Error("Unable to save your settings.");
    return { ok: true };
  });

export const saveIntegrationConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => object(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const value = object(data);
    const id = validId(String(value["id"] ?? ""));
    const db = await adminDb();
    const { data: integration, error: readError } = await db.from("lead_integrations").select("*").eq("id", id).single();
    if (readError || !integration) throw new Error("Integration not found.");
    const name = value["name"] === undefined ? integration.name : String(value["name"]).trim();
    const owner = value["default_owner_id"] === undefined ? integration.default_owner_id : (String(value["default_owner_id"]) || null);
    const project = value["project_id"] === undefined ? integration.project_id : (String(value["project_id"]) || null);
    const mapping = value["field_mapping"] === undefined ? object(integration.field_mapping) : object(value["field_mapping"]);
    const source = value["source"] === undefined ? integration.source : String(value["source"]);
    if (Object.values(mapping).some((v) => typeof v !== "string" || v.length > 200)) throw new Error("Field mappings must contain field names as text.");
    if (!name || name.length > 120 || !["meta_ads", "google_ads", "website", "whatsapp", "organic", "referral", "property_portal", "walk_in", "calling", "other"].includes(source)) {
      throw new Error("Please provide an integration name and a valid lead source.");
    }
    if (owner) {
      if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(owner)) throw new Error("Choose a valid active team member.");
      const { data: member } = await db.from("profiles").select("id").eq("id", owner).eq("is_active", true).maybeSingle();
      if (!member) throw new Error("Choose an active team member.");
    }
    if (project && !/^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(project)) throw new Error("Choose a valid project.");
    const { data: updated, error } = await db.from("lead_integrations").update({
      name, source: source as Integration["source"], default_owner_id: owner, project_id: project,
      field_mapping: mapping as NonNullable<Json>,
      enabled: value["enabled"] === undefined ? integration.enabled : value["enabled"] === true,
      updated_at: new Date().toISOString(),
    }).eq("id", id).select("id").maybeSingle();
    if (error || !updated) throw new Error("Unable to save integration settings.");
    return { ok: true };
  });

export const rotateIntegrationKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => object(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const id = validId(String(object(data)["id"] ?? ""));
    const db = await adminDb();
    const keyBytes = crypto.getRandomValues(new Uint8Array(32));
    const key = [...keyBytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    const { error } = await db.from("integration_secrets").update({ webhook_secret: key, updated_at: new Date().toISOString() }).eq("integration_id", id);
    if (error) throw new Error("Unable to rotate this integration key.");
    await db.from("lead_integrations").update({ status: "awaiting_configuration", meta_webhook_verified_at: null, updated_at: new Date().toISOString() }).eq("id", id);
    return { key };
  });

export const readIntegrationKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => object(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const id = validId(String(object(data)["id"] ?? ""));
    const db = await adminDb();
    const { data: row, error } = await db.from("integration_secrets").select("webhook_secret").eq("integration_id", id).single();
    if (error || !row) throw new Error("Webhook key is unavailable.");
    return { key: row.webhook_secret };
  });

export const saveMetaCredentials = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => object(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const value = object(data);
    const id = validId(String(value["id"] ?? ""));
    const appId = String(value["appId"] ?? "").trim();
    const appSecret = String(value["appSecret"] ?? "").trim();
    const userToken = String(value["userToken"] ?? "").trim();
    if (appId && !/^\d{4,40}$/.test(appId)) throw new Error("Meta App ID should contain digits only.");
    for (const secret of [appSecret, userToken]) if (secret && (secret.length > 5000 || /\s/.test(secret))) throw new Error("Invalid Meta credential format.");
    const db = await adminDb();
    if (appId) {
    const { error } = await db.from("lead_integrations").update({ meta_app_id: appId, meta_api_tested_at: null, meta_webhook_verified_at: null, status: "awaiting_configuration" }).eq("id", id);
      if (error) throw new Error("Unable to save Meta app settings.");
    }
    if (appSecret || userToken) {
      const values: Database["public"]["Tables"]["integration_secrets"]["Update"] = { updated_at: new Date().toISOString() };
      if (appSecret) values.meta_app_secret = appSecret;
      if (userToken) values.meta_user_token = userToken;
      const { error } = await db.from("integration_secrets").update(values).eq("integration_id", id);
      if (error) throw new Error("Unable to save Meta credentials.");
    }
    return { ok: true };
  });

export const loadMetaPages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => object(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const id = validId(String(object(data)["id"] ?? ""));
    const db = await adminDb();
    const [{ data: integration }, { data: secrets }] = await Promise.all([
      db.from("lead_integrations").select("meta_app_id").eq("id", id).single(),
      db.from("integration_secrets").select("meta_user_token").eq("integration_id", id).single(),
    ]);
    if (!integration?.meta_app_id || !secrets?.meta_user_token) throw new Error("Add your Meta App ID and User Access Token first.");
    const response = await fetch(`https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,leadgen_forms{id,name,status}&limit=100&access_token=${encodeURIComponent(secrets.meta_user_token)}`);
    const result = await response.json() as { data?: { id: string; name: string; access_token: string; leadgen_forms?: { data?: { id: string; name: string; status?: string }[] } }[]; error?: { message?: string } };
    if (!response.ok) throw new Error(`Meta could not load your Pages: ${result.error?.message ?? response.status}`);
    const pages = (result["data"] ?? []).map((page) => ({ id: page.id, name: page.name,
      forms: (page.leadgen_forms?.data ?? []).filter((form) => !form.status || form.status === "ACTIVE").map(({ id: formId, name: formName }) => ({ id: formId, name: formName })),
    }));
    const { error } = await db.from("lead_integrations").update({ meta_pages: pages as unknown as NonNullable<Json> }).eq("id", id);
    if (error) throw new Error("Pages loaded, but could not be saved. Please try again.");
    for (const page of result.data ?? []) {
      const { error: pageError } = await db.from("meta_page_credentials").upsert({ integration_id: id, page_id: page.id, page_access_token: page.access_token, updated_at: new Date().toISOString() });
      if (pageError) throw new Error("Page access could not be securely stored.");
    }
    return { pages };
  });

export const selectMetaForm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => object(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const value = object(data);
    const id = validId(String(value["id"] ?? ""));
    const pageId = String(value["pageId"] ?? "");
    const formId = String(value["formId"] ?? "");
    const db = await adminDb();
    const [{ data: secret }, { data: integration }] = await Promise.all([
      db.from("meta_page_credentials").select("page_access_token").eq("integration_id", id).eq("page_id", pageId).single(),
      db.from("lead_integrations").select("meta_pages").eq("id", id).single(),
    ]);
    const pages = (integration?.meta_pages ?? []) as { id: string; name: string; forms: { id: string; name: string }[] }[];
    const page = pages.find((p) => p.id === pageId);
    const form = page?.forms.find((f) => f.id === formId);
    if (!page || !form) throw new Error("Choose a valid Page and active lead form.");
    if (!secret?.page_access_token) throw new Error("The Page was not loaded securely. Reload Pages and try again.");
    const response = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/subscribed_apps?subscribed_fields=leadgen&access_token=${encodeURIComponent(secret.page_access_token)}`, { method: "POST" });
    const result = await response.json() as { success?: boolean; error?: { message?: string } };
    if (!response.ok || !result.success) throw new Error(`Meta could not subscribe the selected Page to lead updates: ${result.error?.message ?? response.status}`);
    const { error } = await db.from("lead_integrations").update({ meta_page_id: pageId, meta_form_id: formId, meta_form_name: form.name,
      name: `Meta · ${page.name} · ${form.name}`, status: "awaiting_configuration", last_error: null, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) throw new Error("Page subscribed, but the CRM could not save this selection.");
    return { ok: true };
  });

export const testIntegration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => object(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const id = validId(String(object(data)["id"] ?? ""));
    const db = await adminDb();
    const { data: integration } = await db.from("lead_integrations").select("*").eq("id", id).single();
    if (!integration) throw new Error("Integration not found.");
    if (!integration.enabled) return { ok: false, message: "Enable this integration before testing it." };
    if (integration.provider !== "meta") {
      const { data: sec } = await db.from("integration_secrets").select("webhook_secret").eq("integration_id", id).single();
      if (!sec?.webhook_secret) return { ok: false, message: "No key configured. Rotate the key first." };
      const origin = new URL(getRequest().url).origin;
      const isGoogle = integration.provider === "google_ads";
      const res = await fetch(`${origin}/api/public/integrations/${isGoogle ? "google" : "webhook"}/${integration.public_token}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...(isGoogle ? {} : { "x-api-key": sec.webhook_secret }) },
        body: JSON.stringify(isGoogle ? { is_test: true, google_key: sec.webhook_secret, lead_id: "crm-self-test" } : { is_test: true }),
      }).catch(() => null);
      if (!res || !res.ok) return { ok: false, message: `Endpoint test failed (${res?.status ?? "unreachable"}).` };
      return { ok: true, message: "Endpoint and key verified. No lead was created. Leads will appear as soon as your platform sends them." };
    }
    const [{ data: secret }, { data: pageSecret }] = await Promise.all([
      db.from("integration_secrets").select("meta_app_secret").eq("integration_id", id).single(),
      db.from("meta_page_credentials").select("page_access_token").eq("integration_id", id).eq("page_id", integration.meta_page_id ?? "").maybeSingle(),
    ]);
    if (!integration.meta_app_id || !integration.meta_page_id || !integration.meta_form_id || !secret?.meta_app_secret || !pageSecret?.page_access_token) {
      return { ok: false, message: "Connect Meta, save the App Secret, and select an active Page and Lead Form first." };
    }
    const response = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(integration.meta_form_id)}/?fields=id,name,status&access_token=${encodeURIComponent(pageSecret.page_access_token)}`);
    const result = await response.json() as { id?: string; name?: string; status?: string; error?: { message?: string } };
    if (!response.ok || result.id !== integration.meta_form_id) {
      const msg = `Meta test failed: ${result.error?.message ?? response.status}`;
      await db.from("lead_integrations").update({ status: "error", last_error: msg, last_error_at: new Date().toISOString() }).eq("id", id);
      return { ok: false, message: msg };
    }
    const { data: updated, error } = await db.from("lead_integrations").update({ meta_api_tested_at: new Date().toISOString(), status: integration.meta_webhook_verified_at ? "connected" : "awaiting_configuration", last_error: null, last_error_at: null }).eq("id", id).select("id").maybeSingle();
    if (error || !updated) throw new Error("Meta responded, but the CRM could not save the test result.");
    return { ok: true, message: `Meta connection verified: ${result.name ?? integration.meta_form_name ?? "Lead Form"}. ${integration.meta_webhook_verified_at ? "Webhook is also subscribed." : "Finish webhook setup in Meta to receive leads."}` };
  });

export const retryEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => object(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const id = validId(String(object(data)["id"] ?? ""));
    const db = await adminDb();
    const { data: event } = await db.from("integration_events").select("*").eq("id", id).single();
    if (!event || event.status !== "failed" || !event.payload || !event.integration_id) throw new Error("This failed request has no safe retry payload.");
    const { data: integration } = await db.from("lead_integrations").select("*").eq("id", event.integration_id).single();
    if (!integration) throw new Error("Integration not found.");
    const m = await import("@/lib/integrations/ingest.server");
    const payload = event.payload;
    let lead: import("@/lib/integrations/ingest.server").NormalizedLead;
    if (integration.provider === "meta") {
      const metaPayload = m.parseMetaRetryPayload(payload);
      if (!metaPayload) throw new Error("This failed request does not contain a safe Meta retry payload.");
      const pageId = metaPayload.pageId ?? integration.meta_page_id ?? "";
      const { data: pageSecret } = await db.from("meta_page_credentials").select("page_access_token").eq("integration_id", integration.id).eq("page_id", pageId).maybeSingle();
      if (!pageSecret?.page_access_token) throw new Error("Reconnect the Meta Page before retrying this event.");
      lead = await m.fetchMetaLead(metaPayload.leadgenId, pageSecret.page_access_token);
    } else {
      const normalized = m.parseNormalizedRetryPayload(payload);
      if (!normalized) throw new Error("This failed request does not contain a safe retry payload.");
      lead = normalized;
    }
    const result = await m.ingestLead(integration as Integration, lead);
    const { error } = await db.from("integration_events").update({ status: result.status, error: result.error ?? null, lead_id: result.leadId ?? null, retry_count: event.retry_count + 1, payload: result.status === "failed" ? event.payload : null }).eq("id", id);
    if (error) throw new Error("Request retried, but its log could not be updated.");
    return { status: result.status, error: result.error ?? null };
  });

export const beginMetaConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => object(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const id = validId(String(object(data)["id"] ?? ""));
    const origin = String(object(data)["origin"] ?? "");
    let url: URL;
    try { url = new URL(origin); } catch { throw new Error("Meta connection must start from the CRM site."); }
    if ((!url.protocol.startsWith("https") && url.hostname !== "localhost") || (url.hostname !== "localhost" && !url.hostname.endsWith(".lovable.app"))) throw new Error("Meta connection must start from the secure CRM site.");
    const db = await adminDb();
    const { data: integration } = await db.from("lead_integrations").select("meta_app_id").eq("id", id).single();
    const appId = integration?.meta_app_id || process.env["META_APP_ID"] || "";
    if (!appId) throw new Error("Add a Meta App ID under Meta setup before connecting.");
    const { data: ownProfile } = await context.supabase.rpc("get_my_profile");
    const profileId = (ownProfile as { id: string }[] | null)?.[0]?.id;
    if (!profileId) throw new Error("Your team profile could not be found.");
    const verifier = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const stateHash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    const hash = [...new Uint8Array(stateHash)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const redirectUri = new URL("/api/public/integrations/meta/oauth/callback", url.origin).toString();
    const { error } = await db.from("meta_oauth_states").insert({ state_hash: hash, integration_id: id, created_by: profileId, redirect_uri: redirectUri, expires_at: new Date(Date.now() + 10 * 60_000).toISOString() });
    if (error) throw new Error("Unable to start Meta connection securely.");
    const authorize = new URL("https://www.facebook.com/v21.0/dialog/oauth");
    authorize.search = new URLSearchParams({ client_id: appId, redirect_uri: redirectUri, state: verifier, response_type: "code", scope: "pages_show_list,pages_read_engagement,leads_retrieval" }).toString();
    return { url: authorize.toString() };
  });

export const saveMetaAppSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => object(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const value = object(data);
    const id = validId(String(value["id"] ?? ""));
    const appId = String(value["appId"] ?? "").trim();
    const appSecret = String(value["appSecret"] ?? "").trim();
    if (!/^\d{4,40}$/.test(appId)) throw new Error("Meta App ID should contain digits only.");
    if (appSecret.length > 5000 || /\s/.test(appSecret)) throw new Error("Invalid Meta App Secret.");
    const db = await adminDb();
    const [{ error: integrationError }, { error: secretError }] = await Promise.all([
      db.from("lead_integrations").update({ meta_app_id: appId, meta_api_tested_at: null, meta_webhook_verified_at: null, status: "awaiting_configuration" }).eq("id", id),
      db.from("integration_secrets").update({ meta_app_secret: appSecret, updated_at: new Date().toISOString() }).eq("integration_id", id),
    ]);
    if (integrationError || secretError) throw new Error("Unable to securely save Meta App settings.");
    return { ok: true };
  });


export const disconnectIntegration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => object(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const id = validId(String(object(data)["id"] ?? ""));
    const db = await adminDb();
    const { data: integration } = await db.from("lead_integrations").select("provider").eq("id", id).single();
    if (!integration) throw new Error("Integration not found.");
    const key = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
    await db.from("integration_secrets").update({ webhook_secret: key, ...(integration.provider === "meta" ? { meta_user_token: null, meta_page_token: null } : {}), updated_at: new Date().toISOString() }).eq("integration_id", id);
    if (integration.provider === "meta") await db.from("meta_page_credentials").delete().eq("integration_id", id);
    const { error } = await db.from("lead_integrations").update({
      status: "not_connected", last_error: null, last_error_at: null,
      ...(integration.provider === "meta" ? { meta_page_id: null, meta_form_id: null, meta_form_name: null, meta_pages: [] as unknown as NonNullable<Json>, meta_api_tested_at: null, meta_webhook_verified_at: null } : {}),
    }).eq("id", id);
    if (error) throw new Error("Unable to disconnect this integration.");
    return { ok: true };
  });
