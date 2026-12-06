import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/integrations/meta/$token")({
  server: {
    handlers: {
      // Meta webhook verification handshake
      GET: async ({ request, params }) => {
        const { loadIntegration, loadSecrets, safeEqual } = await import("@/lib/integrations/ingest.server");
        const integration = await loadIntegration(params.token);
        if (!integration || integration.provider !== "meta") return new Response("Not found", { status: 404 });
        if (!integration.enabled) return new Response("Integration is disabled", { status: 410 });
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
        const [m, security] = await Promise.all([
          import("@/lib/integrations/ingest.server"),
          import("@/lib/integrations/webhook-security"),
        ]);
        const integration = await m.loadIntegration(params.token);
        if (!integration || integration.provider !== "meta") return new Response("Not found", { status: 404 });
        if (!integration.enabled) {
          await m.logEvent({ integration_id: integration.id, provider: "meta", status: "failed", error: "Integration is disabled", external_id: null });
          return new Response("Integration is disabled", { status: 410 });
        }
        const secrets = await m.loadSecrets(integration.id);
        let rawBytes: Uint8Array;
        try {
          rawBytes = await m.readLimitedBody(request);
        } catch {
          await m.logEvent({ integration_id: integration.id, provider: "meta", status: "failed", error: "Meta webhook body exceeded the size limit", external_id: null });
          return new Response("Request body too large", { status: 413 });
        }
        if (!secrets?.meta_app_secret) {
          await m.logEvent({ integration_id: integration.id, provider: "meta", status: "failed", error: "Meta App Secret is not configured", external_id: null });
          return new Response("Meta webhook is not configured", { status: 503 });
        }
        const signature = request.headers.get("x-hub-signature-256");
        if (!await security.verifyMetaSignature(secrets.meta_app_secret, rawBytes, signature)) {
          const reason = !signature ? "Missing Meta signature" : /^sha256=[a-f0-9]{64}$/i.test(signature) ? "Invalid Meta signature" : "Malformed Meta signature";
          await m.logEvent({ integration_id: integration.id, provider: "meta", status: "failed", error: reason, external_id: null });
          return new Response("Invalid signature", { status: 401 });
        }
        let body: Record<string, unknown>;
        try {
          const parsed: unknown = JSON.parse(new TextDecoder().decode(rawBytes));
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !Array.isArray((parsed as Record<string, unknown>)["entry"])) {
            throw new Error("Invalid Meta webhook body");
          }
          body = parsed as Record<string, unknown>;
        } catch {
          await m.logEvent({ integration_id: integration.id, provider: "meta", status: "failed", error: "Invalid signed Meta webhook JSON", external_id: null });
          return new Response("Invalid body", { status: 400 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        for (const entryValue of body["entry"] as unknown[]) {
          if (!entryValue || typeof entryValue !== "object" || Array.isArray(entryValue)) continue;
          const entry = entryValue as Record<string, unknown>;
          const changes = Array.isArray(entry["changes"]) ? entry["changes"] : [];
          for (const changeValue of changes) {
            if (!changeValue || typeof changeValue !== "object" || Array.isArray(changeValue)) continue;
            const change = changeValue as Record<string, unknown>;
            const value = change["value"];
            if (change["field"] !== "leadgen" || !value || typeof value !== "object" || Array.isArray(value)) continue;
            const leadgen = value as Record<string, unknown>;
            const leadgenId = typeof leadgen["leadgen_id"] === "string" ? leadgen["leadgen_id"] : "";
            const pageId = typeof leadgen["page_id"] === "string" ? leadgen["page_id"] : null;
            const formId = typeof leadgen["form_id"] === "string" ? leadgen["form_id"] : null;
            if (!leadgenId || leadgenId.length > 200) continue;
            if (integration.meta_form_id && formId && formId !== integration.meta_form_id) continue;
            const note = { leadgen_id: leadgenId, page_id: pageId, form_id: formId };
          try {
            const { data: pc } = await supabaseAdmin.from("meta_page_credentials").select("page_access_token")
              .eq("integration_id", integration.id).eq("page_id", pageId ?? integration.meta_page_id ?? "").maybeSingle();
            const pageToken = pc?.page_access_token ?? secrets.meta_page_token;
            if (!pageToken) throw new Error("Page access token not configured");
            const lead = await m.fetchMetaLead(leadgenId, pageToken);
            lead.meta = { ...(lead.meta ?? {}), meta_form_name: integration.meta_form_name };
            await m.processAndLog(integration, lead, note);
          } catch (e) {
            const msg = (e as Error).message;
            await m.logEvent({ integration_id: integration.id, provider: "meta", status: "failed", error: msg, external_id: leadgenId, payload: m.createMetaRetryPayload(note) });
            await m.markError(integration, msg);
          }
          }
        }
        return new Response("EVENT_RECEIVED", { status: 200 });
      },
    },
  },
});
