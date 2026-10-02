import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { fetchCampaigns, fetchCurrentProfile, fetchProfiles, fetchProjects, type LeadInsert } from "@/lib/crm/api";
import { LEAD_SOURCES, LEAD_STATUSES, PROPERTY_TYPES } from "@/lib/crm/constants";
import { downloadRows } from "@/lib/crm/lead-export";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Picker } from "@/components/crm/lead-form-dialog";
import { Label } from "@/components/ui/label";

const FIELDS = [
  { key: "full_name", label: "Name *", hints: ["name", "full name", "customer", "customer name", "client name", "lead name"] },
  { key: "mobile", label: "Phone *", hints: ["phone", "mobile", "contact", "number", "phone number"] },
  { key: "whatsapp", label: "WhatsApp", hints: ["whatsapp"] },
  { key: "email", label: "Email", hints: ["email", "e-mail", "mail"] },
  { key: "source", label: "Source", hints: ["source", "lead source"] },
  { key: "campaign", label: "Campaign", hints: ["campaign"] },
  { key: "project", label: "Property / Project", hints: ["property", "project", "interested project"] },
  { key: "property_type", label: "Property Type", hints: ["property type", "type"] },
  { key: "configuration", label: "Configuration", hints: ["configuration", "bhk", "config"] },
  { key: "city", label: "Location / City", hints: ["location", "city"] },
  { key: "budget", label: "Budget", hints: ["budget", "price"] },
  { key: "status", label: "Lead Status", hints: ["status", "lead status"] },
  { key: "stage", label: "Lead Stage", hints: ["stage", "lead stage"] },
  { key: "owner", label: "Assigned To", hints: ["assigned to", "owner", "lead owner", "salesperson", "assigned"] },
  { key: "requirement", label: "Requirement", hints: ["requirement"] },
  { key: "notes", label: "Notes", hints: ["notes", "note", "remarks", "comments"] },
  { key: "follow_up", label: "Follow-up Date", hints: ["follow-up date", "follow up", "followup", "next follow-up"] },
  { key: "created", label: "Created Date", hints: ["created date", "created", "date"] },
] as const;
type FieldKey = (typeof FIELDS)[number]["key"];
type Raw = Record<string, unknown>;
type Checked = { rowNo: number; raw: Raw; payload?: LeadInsert | undefined; error?: string | undefined; dupOf?: string | undefined };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const phone = (v: string) => v.replace(/\D/g, "").slice(-10);
const str = (v: unknown) => (v == null ? "" : String(v).trim());
function matchEnum(v: string, list: readonly { value: string; label: string }[]) {
  const n = norm(v);
  return list.find((x) => norm(x.value) === n || norm(x.label) === n)?.value;
}
function parseNum(v: string) {
  const s = v.toLowerCase().replace(/[,₹\s]/g, "");
  const m = s.match(/^([\d.]+)(cr|crore|l|lac|lakh|k)?/);
  if (!m) return null;
  let n = Number(m[1]);
  if (m[2]?.startsWith("c")) n *= 1e7;
  else if (m[2]?.startsWith("l")) n *= 1e5;
  else if (m[2] === "k") n *= 1e3;
  return Number.isFinite(n) ? n : null;
}
function parseDate(v: unknown) {
  if (v instanceof Date) return v.toISOString();
  const s = str(v);
  if (!s) return null;
  const t = new Date(s);
  return isNaN(t.getTime()) ? undefined : t.toISOString();
}

export function LeadImportDialog({ open, onOpenChange, canUpdate }: { open: boolean; onOpenChange: (o: boolean) => void; canUpdate: boolean }) {
  const qc = useQueryClient();
  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: fetchProjects });
  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: fetchProfiles });
  const { data: campaigns = [] } = useQuery({ queryKey: ["campaigns"], queryFn: fetchCampaigns });
  const { data: me } = useQuery({ queryKey: ["current-profile"], queryFn: fetchCurrentProfile });

  const [step, setStep] = useState<"upload" | "map" | "preview" | "done">("upload");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Raw[]>([]);
  const [map, setMap] = useState<Partial<Record<FieldKey, string>>>({});
  const [checked, setChecked] = useState<Checked[]>([]);
  const [dupMode, setDupMode] = useState<"skip" | "update">("skip");
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<{ total: number; imported: number; updated: number; dups: number; invalid: Checked[] } | null>(null);

  const reset = () => {
    setStep("upload"); setHeaders([]); setRows([]); setMap({}); setChecked([]); setSummary(null); setDupMode("skip"); setFileName("");
  };
  const close = (o: boolean) => { if (!o) reset(); onOpenChange(o); };

  async function onFile(file: File) {
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]!]!;
      const data = XLSX.utils.sheet_to_json<Raw>(ws, { defval: "", raw: true });
      if (!data.length) { toast.error("Import failed: the file has no data rows."); return; }
      const hs = Object.keys(data[0]!);
      const auto: Partial<Record<FieldKey, string>> = {};
      for (const f of FIELDS) {
        const h = hs.find((h) => f.hints.some((hint) => norm(hint) === norm(h)));
        if (h && !Object.values(auto).includes(h)) auto[f.key] = h;
      }
      setFileName(file.name); setHeaders(hs); setRows(data); setMap(auto); setStep("map");
    } catch (e) {
      toast.error(`Import failed: could not read this file (${(e as Error).message}).`);
    }
  }

  async function validate() {
    if (!map.full_name || !map.mobile) { toast.error("Map both Name and Phone columns to continue."); return; }
    setBusy(true);
    try {
      const { data: existing, error } = await supabase.from("leads").select("id,mobile,lead_code");
      if (error) throw error;
      const known = new Map<string, string>();
      for (const l of existing ?? []) known.set(phone(l.mobile), l.id);
      const seen = new Set<string>();
      const byName = <T extends { id: string }>(list: T[], v: string, get: (x: T) => string[]) =>
        list.find((x) => get(x).some((k) => norm(k) === norm(v)))?.id;
      const g = (r: Raw, k: FieldKey) => (map[k] ? r[map[k]!] : "");

      const out: Checked[] = rows.map((r, i) => {
        const rowNo = i + 2;
        const name = str(g(r, "full_name"));
        const mob = str(g(r, "mobile"));
        const p = phone(mob);
        const email = str(g(r, "email"));
        if (name.length < 2) return { rowNo, raw: r, error: "Name is missing" };
        if (p.length !== 10) return { rowNo, raw: r, error: `Invalid phone number "${mob}"` };
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { rowNo, raw: r, error: `Invalid email "${email}"` };
        if (seen.has(p)) return { rowNo, raw: r, error: "Duplicate phone number within the file" };
        seen.add(p);
        const fu = parseDate(g(r, "follow_up"));
        const cr = parseDate(g(r, "created"));
        if (fu === undefined) return { rowNo, raw: r, error: "Invalid follow-up date" };
        if (cr === undefined) return { rowNo, raw: r, error: "Invalid created date" };
        const statusTxt = str(g(r, "status")) || str(g(r, "stage"));
        const status = statusTxt ? matchEnum(statusTxt, LEAD_STATUSES) : "new";
        if (!status) return { rowNo, raw: r, error: `Unknown lead status "${statusTxt}"` };
        const ownerTxt = str(g(r, "owner"));
        const owner = ownerTxt ? profiles.find((x) => x.is_active && [x.full_name, x.email].some((k) => norm(k) === norm(ownerTxt))) : null;
        if (ownerTxt && !owner) return { rowNo, raw: r, error: `Assigned user "${ownerTxt}" not found or deactivated` };
        const budget = str(g(r, "budget"));
        const notes = [str(g(r, "requirement")), str(g(r, "notes"))].filter(Boolean).join("\n");
        const payload: LeadInsert = {
          full_name: name.slice(0, 120),
          mobile: mob.slice(0, 20),
          whatsapp: str(g(r, "whatsapp")).slice(0, 20) || null,
          email: email || null,
          city: str(g(r, "city")) || null,
          project_id: byName(projects, str(g(r, "project")), (x) => [x.name]) ?? null,
          property_type: (matchEnum(str(g(r, "property_type")), PROPERTY_TYPES) ?? null) as never,
          configuration: str(g(r, "configuration")) || null,
          budget_max: budget ? parseNum(budget) : null,
          source: (matchEnum(str(g(r, "source")), LEAD_SOURCES) ?? "other") as never,
          campaign_id: byName(campaigns, str(g(r, "campaign")), (x) => [x.name]) ?? null,
          status: status as never,
          owner_id: owner?.id ?? me?.id ?? null,
          requirement_notes: notes || null,
          next_follow_up_at: fu ?? null,
          created_by: me?.id ?? null,
          raw_payload: r as never,
          ...(cr ? { created_at: cr } : {}),
        };
        return { rowNo, raw: r, payload, dupOf: known.get(p) };
      });
      setChecked(out); setStep("preview");
    } catch (e) {
      toast.error(`Import failed: ${(e as Error).message}`);
    } finally { setBusy(false); }
  }

  const stats = useMemo(() => ({
    invalid: checked.filter((c) => c.error).length,
    dups: checked.filter((c) => !c.error && c.dupOf).length,
    fresh: checked.filter((c) => !c.error && !c.dupOf).length,
  }), [checked]);

  async function runImport() {
    setBusy(true);
    const invalid = checked.filter((c) => c.error);
    const fresh = checked.filter((c) => !c.error && !c.dupOf);
    const dups = checked.filter((c) => !c.error && c.dupOf);
    let imported = 0, updated = 0;
    try {
      for (let i = 0; i < fresh.length; i += 100) {
        const chunk = fresh.slice(i, i + 100);
        const res = await supabase.from("leads").insert(chunk.map((c) => c.payload!)).select("id");
        if (res.error) {
          for (const c of chunk) {
            const one = await supabase.from("leads").insert(c.payload!).select("id");
            if (one.error) invalid.push({ ...c, error: one.error.message });
            else { imported++; await logCreated(one.data.map((x) => x.id)); }
          }
        } else { imported += res.data.length; await logCreated(res.data.map((x) => x.id)); }
      }
      if (dupMode === "update" && canUpdate) {
        for (const c of dups) {
          const { created_by: _c, created_at: _d, ...rest } = c.payload! as LeadInsert & { created_at?: string };
          const res = await supabase.from("leads").update(rest).eq("id", c.dupOf!).select("id");
          if (res.error || !res.data?.length) invalid.push({ ...c, error: res.error?.message ?? "No edit access to existing lead" });
          else updated++;
        }
      }
      setSummary({ total: checked.length, imported, updated, dups: dupMode === "skip" ? dups.length : 0, invalid });
      setStep("done");
      qc.invalidateQueries();
      toast.success(`Import completed: ${imported} lead${imported === 1 ? "" : "s"} imported.`);
    } catch (e) {
      toast.error(`Import failed: ${(e as Error).message}`);
    } finally { setBusy(false); }

    async function logCreated(ids: string[]) {
      await supabase.from("lead_activities").insert(ids.map((id) => ({ lead_id: id, type: "created" as const, title: "Lead created", body: `Imported from ${fileName}.`, actor_id: me?.id ?? null })));
    }
  }

  const downloadErrors = () =>
    summary && downloadRows(summary.invalid.map((c) => ({ Row: c.rowNo, Error: c.error, ...c.raw })), "lead-import-errors", "csv");

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import leads</DialogTitle>
          <DialogDescription>
            {step === "upload" && "Upload an Excel (.xlsx, .xls) or CSV file. Name and Phone are required."}
            {step === "map" && `${rows.length} rows found in ${fileName}. Match your columns to CRM fields.`}
            {step === "preview" && "Review the results before importing."}
            {step === "done" && "Import completed."}
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-border p-10 text-sm text-muted-foreground hover:bg-muted/40">
            <span className="font-medium text-foreground">Click to choose a file</span>
            <span>.xlsx, .xls or .csv</span>
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
        )}

        {step === "map" && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {FIELDS.map((f) => (
                <div key={f.key} className="space-y-1">
                  <Label className="text-xs text-muted-foreground">{f.label}</Label>
                  <Picker value={map[f.key] ?? ""} onChange={(v) => setMap((m) => ({ ...m, [f.key]: v || undefined }))} placeholder="— Not mapped —" options={headers.map((h) => ({ value: h, label: h }))} />
                </div>
              ))}
            </div>
            <p className="text-xs font-medium text-muted-foreground">Preview (first 5 rows)</p>
            <div className="overflow-x-auto rounded border">
              <Table>
                <TableHeader><TableRow>{headers.map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
                <TableBody>
                  {rows.slice(0, 5).map((r, i) => (
                    <TableRow key={i}>{headers.map((h) => <TableCell key={h} className="whitespace-nowrap">{str(r[h] instanceof Date ? (r[h] as Date).toLocaleDateString() : r[h])}</TableCell>)}</TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {step === "preview" && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <Stat label="New leads" value={stats.fresh} />
              <Stat label="Duplicates (existing phone)" value={stats.dups} />
              <Stat label="Invalid rows" value={stats.invalid} />
            </div>
            {stats.dups > 0 && (
              <div className="flex items-center gap-3 rounded border p-3 text-sm">
                <span>Duplicate lead detected for {stats.dups} row(s):</span>
                <div className="w-56">
                  <Picker value={dupMode} onChange={(v) => setDupMode((v || "skip") as "skip" | "update")} placeholder="Skip duplicates"
                    options={[{ value: "skip", label: "Skip duplicates" }, ...(canUpdate ? [{ value: "update", label: "Update existing leads" }] : [])]} />
                </div>
              </div>
            )}
            <div className="max-h-72 overflow-auto rounded border">
              <Table>
                <TableHeader><TableRow><TableHead>Row</TableHead><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Result</TableHead></TableRow></TableHeader>
                <TableBody>
                  {checked.filter((c) => c.error || c.dupOf).map((c) => (
                    <TableRow key={c.rowNo}>
                      <TableCell>{c.rowNo}</TableCell>
                      <TableCell>{str(c.raw[map.full_name!])}</TableCell>
                      <TableCell>{str(c.raw[map.mobile!])}</TableCell>
                      <TableCell className={c.error ? "text-destructive" : "text-muted-foreground"}>{c.error ?? "Duplicate — existing lead"}</TableCell>
                    </TableRow>
                  ))}
                  {!stats.dups && !stats.invalid && <TableRow><TableCell colSpan={4} className="text-center text-sm text-muted-foreground">All rows are valid.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {step === "done" && summary && (
          <div className="space-y-2 text-sm">
            <p>Total rows: <b>{summary.total}</b></p>
            <p>Successfully imported: <b>{summary.imported}</b></p>
            {summary.updated > 0 && <p>Existing leads updated: <b>{summary.updated}</b></p>}
            <p>Duplicates skipped: <b>{summary.dups}</b></p>
            <p>Invalid rows: <b>{summary.invalid.length}</b></p>
            {summary.invalid.length > 0 && <Button variant="outline" size="sm" onClick={downloadErrors}>Download error rows (CSV)</Button>}
          </div>
        )}

        <DialogFooter>
          {step === "map" && <><Button variant="outline" onClick={reset}>Back</Button><Button onClick={validate} disabled={busy}>{busy ? "Checking…" : "Validate"}</Button></>}
          {step === "preview" && <><Button variant="outline" onClick={() => setStep("map")}>Back</Button><Button onClick={runImport} disabled={busy || (stats.fresh === 0 && (dupMode === "skip" || stats.dups === 0))}>{busy ? "Importing…" : `Import ${stats.fresh + (dupMode === "update" ? stats.dups : 0)} lead(s)`}</Button></>}
          {step === "done" && <Button onClick={() => close(false)}>Close</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="rounded border p-3"><div className="text-2xl font-semibold">{value}</div><div className="text-xs text-muted-foreground">{label}</div></div>;
}
