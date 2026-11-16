import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/integrations/google/$token")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const { loadIntegration, loadSecrets, parseGoogle, processAndLog, logEvent, safeEqual } = await import("@/lib/integrations/ingest.server");
        const integration = await loadIntegration(params.token);
        if (!integration || integration.provider !== "google_ads") return Response.json({ error: "Unknown endpoint" }, { status: 404 });
        let p: Record<string, unknown>;
        try { p = (await request.json()) as Record<string, unknown>; } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
        const secrets = await loadSecrets(integration.id);
        const key = typeof p["google_key"] === "string" ? p["google_key"] : "";
        if (!secrets || !safeEqual(key, secrets.webhook_secret)) {
          await logEvent({ integration_id: integration.id, provider: "google_ads", status: "failed", error: "Invalid webhook key", external_id: null });
          return Response.json({ error: "Invalid key" }, { status: 401 });
        }
        if (p["is_test"] === true) {
          await logEvent({ integration_id: integration.id, provider: "google_ads", status: "test", external_id: String(p["lead_id"] ?? ""), error: null });
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          await supabaseAdmin.from("lead_integrations").update({ status: "connected", last_success_at: new Date().toISOString() }).eq("id", integration.id);
          return Response.json({});
        }
        const r = await processAndLog(integration, parseGoogle(p), p);
        if (r.status === "failed") return Response.json({ error: r.error }, { status: 422 });
        return Response.json({});
      },
    },
  },
});
