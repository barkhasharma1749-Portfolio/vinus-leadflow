import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/integrations/webhook/$token")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const { loadIntegration, loadSecrets, parseGeneric, processAndLog, logEvent, safeEqual, readLimitedBody } = await import("@/lib/integrations/ingest.server");
        const integration = await loadIntegration(params.token);
        if (!integration || ["meta", "google_ads"].includes(integration.provider)) return Response.json({ error: "Unknown endpoint" }, { status: 404 });
        if (!integration.enabled) {
          await logEvent({ integration_id: integration.id, provider: integration.provider, status: "failed", error: "Integration is disabled", external_id: null });
          return Response.json({ error: "Integration is disabled" }, { status: 410 });
        }
        const secrets = await loadSecrets(integration.id);
        const key = (request.headers.get("x-api-key") ?? "").trim();
        if (!secrets?.webhook_secret || !key || !safeEqual(key, secrets.webhook_secret)) {
          const reason = !key ? "Missing x-api-key header" : "Invalid x-api-key header";
          await logEvent({ integration_id: integration.id, provider: integration.provider, status: "failed", error: reason, external_id: null });
          return Response.json({ error: "Authentication failed. Provide the current key in the x-api-key header." }, { status: 401 });
        }
        let payload: unknown;
        const ct = request.headers.get("content-type") ?? "";
        let bytes: Uint8Array;
        try { bytes = await readLimitedBody(request); } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Request body too large" }, { status: 413 }); }
        try {
          if (ct.includes("application/x-www-form-urlencoded")) payload = Object.fromEntries(new URLSearchParams(new TextDecoder().decode(bytes)).entries());
          else if (ct.includes("multipart/form-data")) {
            const formBody = new ArrayBuffer(bytes.byteLength);
            new Uint8Array(formBody).set(bytes);
            const rebuilt = new Request(request.url, { method: "POST", headers: request.headers, body: formBody });
            payload = Object.fromEntries((await rebuilt.formData()).entries());
          } else payload = JSON.parse(new TextDecoder().decode(bytes));
          if (!payload || typeof payload !== "object" || Array.isArray(payload)) return Response.json({ error: "Expected an object payload" }, { status: 400 });
        } catch { return Response.json({ error: "Invalid body" }, { status: 400 }); }
        if ((payload as Record<string, unknown>)["is_test"] === true) {
          const { markTestOk } = await import("@/lib/integrations/ingest.server");
          await markTestOk(integration, null);
          return Response.json({ ok: true, status: "test" });
        }
        const r = await processAndLog(integration, parseGeneric(payload, integration.field_mapping as Record<string, string>), payload);
        if (r.status === "failed") return Response.json({ ok: false, error: r.error }, { status: 422 });
        return Response.json({ ok: true, status: r.status, lead_id: r.leadId ?? null });
      },
    },
  },
});
