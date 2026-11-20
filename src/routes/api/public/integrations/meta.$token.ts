import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/integrations/meta/$token")({
  server: {
    handlers: {
      // Meta webhook verification handshake
      GET: async ({ request, params }) => {
        const { loadIntegration, loadSecrets, safeEqual } = await import("@/lib/integrations/ingest.server");
        const integration = await loadIntegration(params.token);
        if (!integration || integration.provider !== "meta") return new Response("Not found", { status: 404 });
        const u = new URL(request.url);
        const secrets = await loadSecrets(integration.id);
        const token = u.searchParams.get("hub.verify_token") ?? "";
        if (u.searchParams.get("hub.mode") === "subscribe" && secrets && safeEqual(token, secrets.webhook_secret)) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          await supabaseAdmin.from("lead_integrations").update({ meta_webhook_verified_at: new Date().toISOString(),
            ...(integration.meta_api_tested_at ? { status: "connected" } : {}) }).eq("id", integration.id);
          return new Response(u.searchParams.get("hub.challenge") ?? "", { status: 200 });
        }
        return new Response("Forbidden", { status: 403 });
      },
      POST: async ({ request, params }) => {
        const m = await import("@/lib/integrations/ingest.server");
        const integration = await m.loadIntegration(params.token);
        if (!integration || integration.provider !== "meta") return new Response("Not found", { status: 404 });
        const secrets = await m.loadSecrets(integration.id);
        let raw: string;
        try { raw = new TextDecoder().decode(await m.readLimitedBody(request)); }
        catch { return new Response("Request body too large", { status: 413 }); }
        if (!secrets?.meta_app_secret) return new Response("Not configured", { status: 503 });
        const sig = (request.headers.get("x-hub-signature-256") ?? "").replace("sha256=", "");
        const expected = await m.hmacSha256Hex(secrets.meta_app_secret, raw);
        if (!m.safeEqual(sig, expected)) {
          await m.logEvent({ integration_id: integration.id, provider: "meta", status: "failed", error: "Invalid Meta signature", external_id: null });
          return new Response("Invalid signature", { status: 401 });
        }
        let body: { entry?: { changes?: { field: string; value: { leadgen_id?: string; page_id?: string; form_id?: string } }[] }[] };
        try { body = JSON.parse(raw); } catch { return new Response("Invalid body", { status: 400 }); }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        for (const entry of body.entry ?? []) for (const ch of entry.changes ?? []) {
          if (ch.field !== "leadgen" || !ch.value.leadgen_id) continue;
          if (integration.meta_form_id && ch.value.form_id && ch.value.form_id !== integration.meta_form_id) continue;
          const note = { leadgen_id: ch.value.leadgen_id, page_id: ch.value.page_id ?? null, form_id: ch.value.form_id ?? null };
          try {
            const { data: pc } = await supabaseAdmin.from("meta_page_credentials").select("page_access_token")
              .eq("integration_id", integration.id).eq("page_id", ch.value.page_id ?? integration.meta_page_id ?? "").maybeSingle();
            const pageToken = pc?.page_access_token ?? secrets.meta_page_token;
            if (!pageToken) throw new Error("Page access token not configured");
            const lead = await m.fetchMetaLead(ch.value.leadgen_id, pageToken);
            lead.meta = { ...(lead.meta ?? {}), meta_form_name: integration.meta_form_name };
            await m.processAndLog(integration, lead, note);
          } catch (e) {
            const msg = (e as Error).message;
            await m.logEvent({ integration_id: integration.id, provider: "meta", status: "failed", error: msg, external_id: ch.value.leadgen_id, payload: note as never });
            await m.markError(integration, msg);
          }
        }
        return new Response("EVENT_RECEIVED", { status: 200 });
      },
    },
  },
});
