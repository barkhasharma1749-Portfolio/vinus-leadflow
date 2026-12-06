import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Copy, KeyRound, Link2, RefreshCw, RotateCcw } from "lucide-react";
import {
  beginMetaConnection, disconnectIntegration, getIntegrationSettings, loadMetaPages, readIntegrationKey, retryEvent, rotateIntegrationKey,
  saveGeneralSettings, saveIntegrationConfig, saveMetaAppSettings, selectMetaForm, testIntegration,
} from "@/lib/integrations/integrations.functions";
import { fetchCurrentProfile, fetchMyPermissions } from "@/lib/crm/api";
import { supabase } from "@/integrations/supabase/client";
import { LEAD_SOURCES } from "@/lib/crm/constants";
import { PageHeader } from "@/components/crm/app-shell";
import { Picker } from "@/components/crm/lead-form-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Vinus Consulting CRM" },
      { name: "description", content: "CRM preferences, lead integrations and integration logs." },
      { property: "og:title", content: "Settings — Vinus Consulting CRM" },
      { property: "og:description", content: "CRM preferences, lead integrations and integration logs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

const STATUS: Record<string, { label: string; cls: string }> = {
  connected: { label: "Connected", cls: "bg-accent/15 text-accent" },
  not_connected: { label: "Not Connected", cls: "bg-muted text-muted-foreground" },
  awaiting_configuration: { label: "Awaiting Configuration", cls: "bg-chart-4/15 text-chart-4" },
  error: { label: "Error", cls: "bg-destructive/10 text-destructive" },
};
const NONE = "__none";

function SettingsPage() {
  const { data: perms } = useQuery({ queryKey: ["my-perms"], queryFn: fetchMyPermissions });
  const [tab, setTab] = useState("general");
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get("meta");
    if (m) { toast.info(m, { duration: 8000 }); setTab("integrations"); window.history.replaceState(null, "", "/settings"); }
  }, []);
  return (
    <div>
      <PageHeader title="Settings" description="Preferences, lead integrations and integration logs" />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="general">General Settings</TabsTrigger>
          <TabsTrigger value="integrations">Lead Integrations</TabsTrigger>
          <TabsTrigger value="logs">Integration Logs</TabsTrigger>
        </TabsList>
        <TabsContent value="general"><General /></TabsContent>
        <TabsContent value="integrations">{perms?.isAdmin ? <Integrations /> : <AdminOnly />}</TabsContent>
        <TabsContent value="logs">{perms?.isAdmin ? <Logs /> : <AdminOnly />}</TabsContent>
      </Tabs>
    </div>
  );
}

function AdminOnly() {
  return <Card><CardContent className="p-6 text-sm text-muted-foreground">Only Admin or Director can manage lead integrations.</CardContent></Card>;
}

function General() {
  const save = useServerFn(saveGeneralSettings);
  const { data: me } = useQuery({ queryKey: ["current-profile"], queryFn: fetchCurrentProfile });
  const [f, setF] = useState({ timezone: "Asia/Kolkata", date_format: "DD MMM YYYY", followup_reminders: true });
  useEffect(() => {
    if (!me) return;
    void supabase.from("user_settings").select("timezone,date_format,followup_reminders").eq("profile_id", me.id).maybeSingle()
      .then(({ data }) => { if (data) setF(data); });
  }, [me]);
  async function submit() {
    try { await save({ data: f }); toast.success("Settings saved."); } catch (e) { toast.error((e as Error).message); }
  }
  return (
    <Card className="mt-4 max-w-xl">
      <CardContent className="space-y-4 p-6">
        <div><Label>Time zone</Label><Input value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })} /></div>
        <div><Label>Date format</Label>
          <Picker value={f.date_format} onChange={(v) => setF({ ...f, date_format: v })}
            options={["DD MMM YYYY", "DD/MM/YYYY", "MM/DD/YYYY"].map((v) => ({ value: v, label: v }))} /></div>
        <div className="flex items-center justify-between"><Label>Follow-up reminders</Label>
          <Switch checked={f.followup_reminders} onCheckedChange={(v) => setF({ ...f, followup_reminders: v })} /></div>
        <Button onClick={submit}>Save Settings</Button>
      </CardContent>
    </Card>
  );
}

function useSettings() {
  const get = useServerFn(getIntegrationSettings);
  return useQuery({ queryKey: ["integration-settings"], queryFn: () => get() });
}
type Data = Awaited<ReturnType<typeof getIntegrationSettings>>;
type Integ = Data["integrations"][number];

const copy = (t: string) => { void navigator.clipboard.writeText(t); toast.success("Copied."); };

function Integrations() {
  const { data, isLoading } = useSettings();
  if (isLoading || !data) return <p className="mt-4 text-sm text-muted-foreground">Loading…</p>;
  return (
    <div className="mt-4 grid gap-4 xl:grid-cols-2">
      {data.integrations.map((i) => <IntegrationCard key={i.id} i={i} data={data} />)}
    </div>
  );
}

function IntegrationCard({ i, data }: { i: Integ; data: Data }) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["integration-settings"] });
  const fns = {
    key: useServerFn(readIntegrationKey), rotate: useServerFn(rotateIntegrationKey), save: useServerFn(saveIntegrationConfig),
    test: useServerFn(testIntegration), disconnect: useServerFn(disconnectIntegration),
  };
  const [key, setKey] = useState("");
  const [owner, setOwner] = useState(i.default_owner_id ?? NONE);
  const [project, setProject] = useState(i.project_id ?? NONE);
  const [source, setSource] = useState(i.source);
  const [mapping, setMapping] = useState(JSON.stringify(i.field_mapping ?? {}, null, 0));
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const path = i.provider === "meta" ? "meta" : i.provider === "google_ads" ? "google" : "webhook";
  const url = `${origin}/api/public/integrations/${path}/${i.public_token}`;
  const st = STATUS[i.status] ?? { label: "Not Connected", cls: "bg-muted text-muted-foreground" };

  async function run<T>(fn: () => Promise<T>, ok?: string) {
    try { const r = await fn(); if (ok) toast.success(ok); refresh(); return r; } catch (e) { toast.error((e as Error).message, { duration: 8000 }); return undefined; }
  }
  async function saveCfg() {
    let m: Record<string, string> = {};
    try { m = mapping.trim() ? JSON.parse(mapping) : {}; } catch { toast.error("Field mapping must be valid JSON."); return; }
    await run(() => fns.save({ data: { id: i.id, default_owner_id: owner === NONE ? "" : owner, project_id: project === NONE ? "" : project, source, field_mapping: m } }), "Integration settings saved.");
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
        <div><CardTitle className="text-base">{TITLES[i.provider] ?? i.name}</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">{i.name}</p></div>
        <span className={`rounded-full px-2 py-0.5 text-xs ${st.cls}`}>{st.label}</span>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {i.last_error && <p className="rounded-md bg-destructive/10 p-2 text-xs text-destructive">Last error: {i.last_error}</p>}
        {i.last_success_at && <p className="text-xs text-muted-foreground">Last lead received {new Date(i.last_success_at).toLocaleString("en-IN")}</p>}

        {i.provider === "meta" && <MetaSetup i={i} data={data} url={url} refresh={refresh} />}

        <div>
          <Label>{i.provider === "meta" ? "Callback URL (Meta webhook)" : "Webhook URL"}</Label>
          <div className="flex gap-2"><Input readOnly value={url} /><Button variant="outline" size="icon" onClick={() => copy(url)} aria-label="Copy URL"><Copy className="size-4" /></Button></div>
        </div>
        <div>
          <Label>{i.provider === "meta" ? "Verify token" : i.provider === "google_ads" ? "Key (Google Ads)" : "API key (x-api-key header)"}</Label>
          <div className="flex gap-2">
            <Input readOnly value={key || "••••••••••••••••"} />
            <Button variant="outline" size="icon" aria-label="Show key" onClick={async () => { const r = await run(() => fns.key({ data: { id: i.id } })); if (r) setKey(r.key); }}><KeyRound className="size-4" /></Button>
            {key && <Button variant="outline" size="icon" aria-label="Copy key" onClick={() => copy(key)}><Copy className="size-4" /></Button>}
            <Button variant="outline" size="icon" aria-label="Rotate key" onClick={async () => { if (!confirm("Generate a new key? The old one stops working immediately.")) return; const r = await run(() => fns.rotate({ data: { id: i.id } }), "New key generated."); if (r) setKey(r.key); }}><RefreshCw className="size-4" /></Button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <div><Label>Assign new leads to</Label>
            <Picker value={owner} onChange={setOwner} options={[{ value: NONE, label: "Unassigned" }, ...data.team.map((t) => ({ value: t.id, label: t.full_name }))]} /></div>
          <div><Label>Default project</Label>
            <Picker value={project} onChange={setProject} options={[{ value: NONE, label: "Match from payload" }, ...data.projects.map((p) => ({ value: p.id, label: p.name }))]} /></div>
          <div><Label>Lead source</Label>
            <Picker value={source} onChange={setSource} options={LEAD_SOURCES.map((s) => ({ value: s.value, label: s.label }))} /></div>
        </div>
        {(i.provider === "website" || i.provider === "automation") && (
          <div><Label>Field mapping (CRM field → your field name), JSON</Label>
            <Input value={mapping} onChange={(e) => setMapping(e.target.value)} placeholder='{"name":"your-name","phone":"your-phone"}' /></div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={saveCfg}>Save</Button>
          <Button size="sm" variant="outline" onClick={async () => { const r = await run(() => fns.test({ data: { id: i.id } })); if (r) (r.ok ? toast.success : toast.info)(r.message, { duration: 8000 }); }}>Test Connection</Button>
          <Button size="sm" variant="outline" className="text-destructive" onClick={async () => { if (!confirm("Disconnect this integration? Its key will be replaced and it stops receiving leads until reconfigured.")) return; await run(() => fns.disconnect({ data: { id: i.id } }), "Integration disconnected."); setKey(""); }}>Disconnect</Button>
        </div>
        <Instructions i={i} url={url} />
      </CardContent>
    </Card>
  );
}

const TITLES: Record<string, string> = {
  meta: "Facebook & Instagram Lead Ads", google_ads: "Google Ads", website: "Website / WordPress Forms", automation: "Other CRM & Platforms (Zapier, Make, n8n)",
};

function MetaSetup({ i, data, url, refresh }: { i: Integ; data: Data; url: string; refresh: () => void }) {
  const saveApp = useServerFn(saveMetaAppSettings), begin = useServerFn(beginMetaConnection), load = useServerFn(loadMetaPages), pick = useServerFn(selectMetaForm);
  const [appId, setAppId] = useState(i.meta_app_id ?? data.metaAppId);
  const [secret, setSecret] = useState("");
  const pages = (i.meta_pages ?? []) as { id: string; name: string; forms: { id: string; name: string }[] }[];
  const [pageId, setPageId] = useState(i.meta_page_id ?? pages[0]?.id ?? "");
  const [formId, setFormId] = useState(i.meta_form_id ?? "");
  const forms = pages.find((p) => p.id === pageId)?.forms ?? [];
  const err = (e: unknown) => toast.error((e as Error).message, { duration: 8000 });
  void url;
  return (
    <div className="space-y-3 rounded-md border border-border p-3">
      <p className="text-xs font-medium">1. Meta App credentials</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input placeholder="Meta App ID" value={appId} onChange={(e) => setAppId(e.target.value)} />
        <Input type="password" placeholder="App Secret (stored securely)" value={secret} onChange={(e) => setSecret(e.target.value)} />
      </div>
      <Button size="sm" variant="outline" onClick={async () => { try { await saveApp({ data: { id: i.id, appId, appSecret: secret } }); setSecret(""); toast.success("Meta App saved."); refresh(); } catch (e) { err(e); } }}>Save App</Button>
      <p className="text-xs font-medium">2. Connect your Facebook account</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={async () => { try { const r = await begin({ data: { id: i.id, origin: window.location.origin } }); window.top ? (window.top.location.href = r.url) : (window.location.href = r.url); } catch (e) { err(e); } }}><Link2 className="mr-1 size-4" />Connect with Facebook</Button>
        <Button size="sm" variant="outline" onClick={async () => { try { const r = await load({ data: { id: i.id } }); toast.success(`${r.pages.length} Page(s) loaded.`); refresh(); } catch (e) { err(e); } }}>Load Pages & Forms</Button>
      </div>
      {pages.length > 0 && (<>
        <p className="text-xs font-medium">3. Select Page and Lead Form</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Picker value={pageId} onChange={(v) => { setPageId(v); setFormId(""); }} options={pages.map((p) => ({ value: p.id, label: p.name }))} />
          <Picker value={formId || NONE} onChange={setFormId} options={[{ value: NONE, label: "Choose a form" }, ...forms.map((f) => ({ value: f.id, label: f.name }))]} />
        </div>
        <Button size="sm" variant="outline" disabled={!formId || formId === NONE} onClick={async () => { try { await pick({ data: { id: i.id, pageId, formId } }); toast.success("Page subscribed to new leads."); refresh(); } catch (e) { err(e); } }}>Use this form</Button>
      </>)}
      {i.meta_form_name && <p className="text-xs text-muted-foreground">Selected form: {i.meta_form_name}. Webhook {i.meta_webhook_verified_at ? "verified" : "not verified yet"} · API {i.meta_api_tested_at ? "tested" : "not tested yet"}.</p>}
    </div>
  );
}

function Instructions({ i, url }: { i: Integ; url: string }) {
  const sample = JSON.stringify({ name: "<customer name>", phone: "<customer phone>", external_id: "<unique form submission id>" }, null, 2);
  const steps: Record<string, React.ReactNode> = {
    meta: <ol className="list-decimal space-y-1 pl-4">
      <li>At developers.facebook.com create a Business app, add <b>Facebook Login</b> and <b>Webhooks</b>.</li>
      <li>In Facebook Login settings add this Valid OAuth Redirect URI: <code className="break-all">{url.replace(/meta\/[^/]+$/, "meta/oauth/callback")}</code></li>
      <li>Paste the App ID and App Secret above, click Save App, then Connect with Facebook and approve leads_retrieval, pages_show_list, pages_read_engagement.</li>
      <li>Load Pages &amp; Forms, choose your Page and Lead Form, click Use this form.</li>
      <li>In Webhooks → Page, subscribe with the Callback URL and Verify token above and tick the <b>leadgen</b> field.</li>
      <li>Click Test Connection. It shows Connected only after both Meta checks pass. Use Meta's Lead Ads Testing Tool to send a test lead.</li>
    </ol>,
    google_ads: <ol className="list-decimal space-y-1 pl-4">
      <li>Google Ads → Assets → Lead forms → open your form → Lead delivery → Webhook integration.</li>
      <li>Paste the Webhook URL into "Webhook URL" and the Key into "Key".</li>
      <li>Click <b>Send test data</b>. The card turns Connected when the test reaches the CRM.</li>
    </ol>,
    website: <div className="space-y-1">
      <p>Send a POST to the Webhook URL with the current CRM key in the <code>x-api-key</code> header (no Bearer prefix and no key in the URL). WordPress: configure the webhook add-on to send this exact header. Required JSON fields are name and phone.</p>
      <pre className="overflow-x-auto rounded bg-muted p-2 text-xs">{`POST ${url}\nx-api-key: <CURRENT_CRM_KEY>\nContent-Type: application/json\n\n${sample}`}</pre>
      <p className="text-muted-foreground">Replace the placeholders with real form values; a valid request creates a lead. If the key was rotated, copy the new key from this card into WordPress.</p>
    </div>,
    automation: <div className="space-y-1">
      <p>Zapier (Webhooks by Zapier → POST), Make (HTTP → Make a request) or n8n (HTTP Request): method POST, URL above, header <code>x-api-key</code>, body JSON. Map their field names using the field mapping box, e.g. <code>{'{"name":"contact.full_name","phone":"contact.mobile"}'}</code> (dot paths supported).</p>
      <pre className="overflow-x-auto rounded bg-muted p-2 text-xs">{sample}</pre>
    </div>,
  };
  return <details className="rounded-md border border-border p-3 text-xs"><summary className="cursor-pointer font-medium">Setup instructions</summary><div className="mt-2">{steps[i.provider]}</div></details>;
}

function Logs() {
  const { data, isLoading } = useSettings();
  const qc = useQueryClient();
  const retry = useServerFn(retryEvent);
  const name = (id: string | null) => data?.integrations.find((x) => x.id === id)?.name ?? "—";
  return (
    <Card className="mt-4"><CardContent className="overflow-x-auto p-0">
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
          <tr>{["Date & time", "Provider", "Lead", "External Lead ID", "Status", "Error", ""].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {isLoading && <tr><td colSpan={7} className="px-4 py-6 text-muted-foreground">Loading…</td></tr>}
          {data && data.events.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-muted-foreground">No incoming requests yet.</td></tr>}
          {data?.events.map((e) => (
            <tr key={e.id} className="border-b last:border-0">
              <td className="px-4 py-3 whitespace-nowrap">{new Date(e.received_at).toLocaleString("en-IN")}</td>
              <td className="px-4 py-3">{name(e.integration_id)}</td>
      <td className="px-4 py-3">{e.lead_id ? <a className="text-primary underline" href={`/leads/${e.lead_id}`}>Open lead</a> : "—"}</td>
              <td className="px-4 py-3 break-all">{e.external_id || "—"}</td>
              <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs ${e.status === "success" ? "bg-accent/15 text-accent" : e.status === "failed" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}>
                {e.status === "success" ? "Success" : e.status === "failed" ? "Failed" : e.status === "duplicate" ? "Duplicate (skipped)" : "Test"}</span></td>
              <td className="px-4 py-3 text-xs text-muted-foreground">{e.error || "—"}{e.retry_count > 0 ? ` · retried ${e.retry_count}×` : ""}</td>
              <td className="px-2 py-3">{e.status === "failed" && (
                <Button size="sm" variant="ghost" onClick={async () => {
                  try { const r = await retry({ data: { id: e.id } }); toast[r.status === "failed" ? "error" : "success"](r.status === "failed" ? `Retry failed: ${r.error}` : `Retry result: ${r.status}`); qc.invalidateQueries({ queryKey: ["integration-settings"] }); }
                  catch (err) { toast.error((err as Error).message); }
                }}><RotateCcw className="mr-1 size-3" />Retry</Button>)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </CardContent></Card>
  );
}