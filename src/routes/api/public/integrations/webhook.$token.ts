import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/integrations/webhook/$token")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const { loadIntegration, loadSecrets, parseGeneric, processAndLog, logEvent, safeEqual } = await import("@/lib/integrations/ingest.server");
        const integration = await loadIntegration(params.token);
        if (!integration || ["meta", "google_ads"].includes(integration.provider)) return Response.json({ error: "Unknown endpoint" }, { status: 404 });
        const secrets = await loadSecrets(integration.id);
        const key = request.headers.get("x-api-key") ?? new URL(request.url).searchParams.get("key") ?? "";
        if (!secrets || !safeEqual(key, secrets.webhook_secret)) {
          await logEvent({ integration_id: integration.id, provider: integration.provider, status: "failed", error: "Invalid API key", external_id: null });
          return Response.json({ error: "Invalid API key" }, { status: 401 });
        }
        let payload: unknown;
        const ct = request.headers.get("content-type") ?? "";
        try {
          payload = ct.includes("application/x-www-form-urlencoded") || ct.includes("multipart/form-data")
            ? Object.fromEntries((await request.formData()).entries())
            : await request.json();
        } catch { return Response.json({ error: "Invalid body" }, { status: 400 }); }
        const r = await processAndLog(integration, parseGeneric(payload, integration.field_mapping as Record<string, string>), payload);
        if (r.status === "failed") return Response.json({ ok: false, error: r.error }, { status: 422 });
        return Response.json({ ok: true, status: r.status, lead_id: r.leadId ?? null });
      },
    },
  },
});
