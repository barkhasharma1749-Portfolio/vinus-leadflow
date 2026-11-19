import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/integrations/meta/oauth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const back = (msg: string) => Response.redirect(new URL(`/settings?meta=${encodeURIComponent(msg)}`, url.origin).toString(), 302);
        const state = url.searchParams.get("state") ?? "";
        const code = url.searchParams.get("code") ?? "";
        if (!/^[a-f0-9]{64}$/.test(state) || !code || code.length > 2000) return back("Meta sign-in was cancelled or invalid.");
        const hashBytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(state));
        const hash = [...new Uint8Array(hashBytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const { data: rows } = await db.rpc("consume_meta_oauth_state", { _state_hash: hash });
        const st = rows?.[0];
        if (!st) return back("Meta sign-in expired. Please try again.");
        const [{ data: integ }, { data: sec }] = await Promise.all([
          db.from("lead_integrations").select("meta_app_id").eq("id", st.integration_id).single(),
          db.from("integration_secrets").select("meta_app_secret").eq("integration_id", st.integration_id).single(),
        ]);
        if (!integ?.meta_app_id || !sec?.meta_app_secret) return back("Save your Meta App ID and App Secret first.");
        const tok = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
        tok.search = new URLSearchParams({ client_id: integ.meta_app_id, client_secret: sec.meta_app_secret, redirect_uri: st.redirect_uri, code }).toString();
        const res = await fetch(tok);
        const body = (await res.json()) as { access_token?: string; error?: { message?: string } };
        if (!res.ok || !body.access_token) {
          await db.from("lead_integrations").update({ status: "error", last_error: `Meta sign-in failed: ${body.error?.message ?? res.status}`, last_error_at: new Date().toISOString() }).eq("id", st.integration_id);
          return back("Meta sign-in failed. See the error on the Meta card.");
        }
        await db.from("integration_secrets").update({ meta_user_token: body.access_token, updated_at: new Date().toISOString() }).eq("integration_id", st.integration_id);
        return back("Meta account connected. Now load your Pages and pick a Lead Form.");
      },
    },
  },
});