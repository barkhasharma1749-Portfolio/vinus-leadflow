import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/integrations/google/$token")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const { loadIntegration, loadSecrets, parseGoogle, processAndLog, logEvent, safeEqual, readLimitedBody } = await import("@/lib/integrations/ingest.server");
        const integration = await loadIntegration(params.token);
        if (!integration || integration.provider !== "google_ads") return Response.json({ error: "Unknown endpoint" }, { status: 404 });
        if (!integration.enabled) {
          await logEvent({ integration_id: integration.id, provider: "google_ads", status: "failed", error: "Integration is disabled", external_id: null });
          return Response.json({ error: "Integration is disabled" }, { status: 410 });
        }
        let p: Record<string, unknown>;
        try {
          const raw = new TextDecoder().decode(await readLimitedBody(request));
          const parsed: unknown = JSON.parse(raw);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return Response.json({ error: "Expected a JSON object" }, { status: 400 });
          p = parsed as Record<string, unknown>;
        } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Invalid JSON" }, { status: 400 }); }
        const secrets = await loadSecrets(integration.id);
        const key = typeof p["google_key"] === "string" ? p["google_key"] : "";
        if (!secrets || !safeEqual(key, secrets.webhook_secret)) {
          await logEvent({ integration_id: integration.id, provider: "google_ads", status: "failed", error: "Invalid webhook key", external_id: null });
          return Response.json({ error: "Invalid key" }, { status: 401 });
        }
        if (p["is_test"] === true) {
          const { markTestOk } = await import("@/lib/integrations/ingest.server");
          await markTestOk(integration, typeof p["lead_id"] === "string" ? p["lead_id"] : null);
          return Response.json({});
        }
        const r = await processAndLog(integration, parseGoogle(p), p);
        if (r.status === "failed") return Response.json({ error: r.error }, { status: 422 });
        return Response.json({});
      },
    },
  },
});
