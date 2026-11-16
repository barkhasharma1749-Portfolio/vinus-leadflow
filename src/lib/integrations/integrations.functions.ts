import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(supabase: { rpc: (fn: "is_admin_like") => PromiseLike<{ data: unknown }> }) {
  const { data } = await supabase.rpc("is_admin_like");
  if (data !== true) throw new Error("Only Admin or Director can manage integrations.");
}

const idInput = (i: { id: string }) => {
  if (!/^[0-9a-f-]{36}$/.test(i.id)) throw new Error("Invalid id");
  return i;
};

/** Returns the webhook key/verify token for an integration so the admin can paste it into the provider. */
export const getIntegrationKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(idInput)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: s } = await supabaseAdmin.from("integration_secrets").select("webhook_secret,meta_app_secret,meta_page_token").eq("integration_id", data.id).maybeSingle();
    return { key: s?.webhook_secret ?? "", hasAppSecret: !!s?.meta_app_secret, hasPageToken: !!s?.meta_page_token };
  });

export const rotateIntegrationKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(idInput)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    const key = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    await supabaseAdmin.from("integration_secrets").update({ webhook_secret: key, updated_at: new Date().toISOString() }).eq("integration_id", data.id);
    return { ok: true };
  });

export const saveMetaCredentials = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string; appSecret?: string; pageToken?: string; pageId?: string }) => {
    idInput(i);
    for (const v of [i.appSecret, i.pageToken, i.pageId]) if (v && (v.length > 1000 || /\s/.test(v))) throw new Error("Invalid credential format");
    return i;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const upd: Record<string, string> = { updated_at: new Date().toISOString() };
    if (data.appSecret) upd["meta_app_secret"] = data.appSecret;
    if (data.pageToken) upd["meta_page_token"] = data.pageToken;
    await supabaseAdmin.from("integration_secrets").update(upd).eq("integration_id", data.id);
    if (data.pageId) await supabaseAdmin.from("lead_integrations").update({ meta_page_id: data.pageId }).eq("id", data.id);
    return { ok: true };
  });

/** Verifies Meta credentials against the Graph API. Only sets Connected when Meta confirms access. */
export const testIntegration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(idInput)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: integ } = await supabaseAdmin.from("lead_integrations").select("*").eq("id", data.id).single();
    if (!integ) throw new Error("Integration not found");
    if (integ.provider !== "meta") {
      return { ok: integ.status === "connected", message: integ.status === "connected"
        ? "A real lead or test has been received successfully." : "Waiting for the first lead or provider test submission." };
    }
    const { data: s } = await supabaseAdmin.from("integration_secrets").select("*").eq("integration_id", data.id).single();
    if (!s?.meta_page_token || !s.meta_app_secret || !integ.meta_page_id) return { ok: false, message: "Add the Page ID, App Secret and Page Access Token first." };
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(integ.meta_page_id)}/leadgen_forms?fields=id,name,status&limit=25&access_token=${encodeURIComponent(s.meta_page_token)}`);
    const body = (await res.json()) as { data?: { name: string }[]; error?: { message: string } };
    if (!res.ok) {
      const msg = `Meta: ${body.error?.message ?? res.status}`;
      await supabaseAdmin.from("lead_integrations").update({ status: "error", last_error: msg, last_error_at: new Date().toISOString() }).eq("id", data.id);
      return { ok: false, message: msg };
    }
    await supabaseAdmin.from("lead_integrations").update({ status: "connected", last_error: null }).eq("id", data.id);
    return { ok: true, message: `Connected. ${body.data?.length ?? 0} lead form(s) found: ${(body.data ?? []).map((f) => f.name).slice(0, 5).join(", ")}` };
  });

/** Re-processes a failed event. Duplicate protection (integration + external id) prevents double leads. */
export const retryEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(idInput)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const m = await import("@/lib/integrations/ingest.server");
    const { data: ev } = await supabaseAdmin.from("integration_events").select("*").eq("id", data.id).single();
    if (!ev || ev.status !== "failed" || !ev.payload || !ev.integration_id) throw new Error("This event cannot be retried (no stored data).");
    const { data: integ } = await supabaseAdmin.from("lead_integrations").select("*").eq("id", ev.integration_id).single();
    if (!integ) throw new Error("Integration not found");
    const p = ev.payload as Record<string, unknown>;
    let lead: import("@/lib/integrations/ingest.server").NormalizedLead;
    if (integ.provider === "google_ads") lead = m.parseGoogle(p);
    else if (integ.provider === "meta") {
      const s = await m.loadSecrets(integ.id);
      if (!s?.meta_page_token) throw new Error("Page access token not configured");
      lead = await m.fetchMetaLead(String(p["leadgen_id"]), s.meta_page_token);
    } else lead = m.parseGeneric(p, integ.field_mapping as Record<string, string>);
    const r = await m.ingestLead(integ, lead);
    await supabaseAdmin.from("integration_events").update({
      status: r.status, error: r.error ?? null, lead_id: r.leadId ?? null, retry_count: ev.retry_count + 1,
      payload: r.status === "failed" ? ev.payload : null,
    }).eq("id", ev.id);
    return { status: r.status, error: r.error ?? null };
  });
