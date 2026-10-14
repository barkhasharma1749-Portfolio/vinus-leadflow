import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import {
  createLead,
  fetchCampaigns,
  fetchCurrentProfile,
  fetchProfiles,
  fetchProjects,
  updateLead,
  type LeadRelated,
} from "@/lib/crm/api";
import { DEPARTMENTS, LEAD_SOURCES, LEAD_STATUSES, PROPERTY_TYPES, labelFor } from "@/lib/crm/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const schema = z.object({
  full_name: z.string().trim().min(2, "Name is required").max(120),
  mobile: z.string().trim().min(6, "Mobile is required").max(20),
  whatsapp: z.string().trim().max(20).optional(),
  email: z.string().trim().email("Invalid email").max(255).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional(),
  configuration: z.string().trim().max(80).optional(),
  requirement_notes: z.string().trim().max(1000).optional(),
});

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead?: LeadRelated | null;
};

export function LeadFormDialog({ open, onOpenChange, lead }: Props) {
  const queryClient = useQueryClient();
  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: fetchProjects });
  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: fetchProfiles });
  const { data: campaigns = [] } = useQuery({ queryKey: ["campaigns"], queryFn: fetchCampaigns });
  const { data: me } = useQuery({ queryKey: ["current-profile"], queryFn: fetchCurrentProfile });

  const [form, setForm] = useState({
    full_name: "",
    mobile: "",
    whatsapp: "",
    email: "",
    city: "",
    project_id: "",
    property_type: "residential",
    configuration: "",
    budget_min: "",
    budget_max: "",
    source: "website",
    campaign_id: "",
    status: "new",
    owner_id: "",
    requirement_notes: "",
    next_follow_up_at: "",
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      full_name: lead?.full_name ?? "",
      mobile: lead?.mobile ?? "",
      whatsapp: lead?.whatsapp ?? "",
      email: lead?.email ?? "",
      city: lead?.city ?? "",
      project_id: lead?.project_id ?? "",
      property_type: lead?.property_type ?? "residential",
      configuration: lead?.configuration ?? "",
      budget_min: lead?.budget_min ? String(lead.budget_min) : "",
      budget_max: lead?.budget_max ? String(lead.budget_max) : "",
      source: lead?.source ?? "website",
      campaign_id: lead?.campaign_id ?? "",
      status: lead?.status ?? "new",
      owner_id: lead?.owner_id ?? me?.id ?? "",
      requirement_notes: lead?.requirement_notes ?? "",
      next_follow_up_at: lead?.next_follow_up_at ? lead.next_follow_up_at.slice(0, 16) : "",
    });
  }, [open, lead, me?.id]);

  const [dept, setDept] = useState("");
  useEffect(() => {
    if (!open) return;
    const ownerId = lead?.owner_id ?? me?.id;
    setDept(profiles.find((p) => p.id === ownerId)?.department ?? "");
  }, [open, lead, me?.id, profiles]);

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = schema.safeParse(form);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid details");
      const payload = {
        full_name: form.full_name.trim(),
        mobile: form.mobile.trim(),
        whatsapp: form.whatsapp.trim() || null,
        email: form.email.trim() || null,
        city: form.city.trim() || null,
        project_id: form.project_id || null,
        property_type: form.property_type as never,
        configuration: form.configuration.trim() || null,
        budget_min: form.budget_min ? Number(form.budget_min) : null,
        budget_max: form.budget_max ? Number(form.budget_max) : null,
        source: form.source as never,
        campaign_id: form.campaign_id || null,
        status: form.status as never,
        owner_id: form.owner_id || null,
        requirement_notes: form.requirement_notes.trim() || null,
        next_follow_up_at: form.next_follow_up_at ? new Date(form.next_follow_up_at).toISOString() : null,
      };
      if (lead) await updateLead(lead.id, payload);
      else await createLead({ ...payload, created_by: me?.id ?? null }, me?.id);
    },
    onSuccess: () => {
      toast.success(lead ? "Lead updated successfully." : "Lead created successfully.");
      queryClient.invalidateQueries();
      onOpenChange(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const set = (key: keyof typeof form) => (value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{lead ? `Edit ${lead.full_name}` : "Add new lead"}</DialogTitle>
          <DialogDescription>Capture the enquiry details and requirement.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name *">
            <Input value={form.full_name} onChange={(e) => set("full_name")(e.target.value)} maxLength={120} />
          </Field>
          <Field label="Mobile *">
            <Input value={form.mobile} onChange={(e) => set("mobile")(e.target.value)} maxLength={20} />
          </Field>
          <Field label="WhatsApp">
            <Input value={form.whatsapp} onChange={(e) => set("whatsapp")(e.target.value)} maxLength={20} />
          </Field>
          <Field label="Email">
            <Input value={form.email} onChange={(e) => set("email")(e.target.value)} maxLength={255} />
          </Field>
          <Field label="City">
            <Input value={form.city} onChange={(e) => set("city")(e.target.value)} maxLength={80} />
          </Field>
          <Field label="Interested project">
            <Picker
              value={form.project_id}
              onChange={set("project_id")}
              placeholder="Select project"
              options={projects.map((p) => ({ value: p.id, label: p.name }))}
            />
          </Field>
          <Field label="Property type">
            <Picker
              value={form.property_type}
              onChange={set("property_type")}
              options={PROPERTY_TYPES.map((t) => ({ value: t.value, label: t.label }))}
            />
          </Field>
          <Field label="Configuration">
            <Input
              value={form.configuration}
              onChange={(e) => set("configuration")(e.target.value)}
              placeholder="3 BHK"
              maxLength={80}
            />
          </Field>
          <Field label="Budget min (₹)">
            <Input type="number" value={form.budget_min} onChange={(e) => set("budget_min")(e.target.value)} />
          </Field>
          <Field label="Budget max (₹)">
            <Input type="number" value={form.budget_max} onChange={(e) => set("budget_max")(e.target.value)} />
          </Field>
          <Field label="Lead source">
            <Picker
              value={form.source}
              onChange={set("source")}
              options={LEAD_SOURCES.map((s) => ({ value: s.value, label: s.label }))}
            />
          </Field>
          <Field label="Campaign">
            <Picker
              value={form.campaign_id}
              onChange={set("campaign_id")}
              placeholder="No campaign"
              options={campaigns.map((c) => ({ value: c.id, label: c.name }))}
            />
          </Field>
          <Field label="Lead status">
            <Picker
              value={form.status}
              onChange={set("status")}
              options={LEAD_STATUSES.map((s) => ({ value: s.value, label: s.label }))}
            />
          </Field>
          <Field label="Department">
            <Picker
              value={dept}
              onChange={(d) => {
                setDept(d);
                const cur = profiles.find((p) => p.id === form.owner_id);
                if (cur && cur.department !== d) set("owner_id")("");
              }}
              placeholder="Select department"
              options={DEPARTMENTS.map((d) => ({ value: d, label: d }))}
            />
          </Field>
          <Field label="Assigned to">
            <Picker
              value={form.owner_id}
              onChange={set("owner_id")}
              placeholder={dept ? "Select team member" : "Select department first"}
              options={profiles
                .filter((p) => p.id === form.owner_id || (p.is_active && (!dept || p.department === dept)))
                .map((p) => ({
                  value: p.id,
                  label: `${p.full_name} · ${p.designation ?? labelFor(p.team_role)}${p.is_active ? "" : " (inactive)"}`,
                }))}
            />
          </Field>
          <Field label="Next follow-up">
            <Input
              type="datetime-local"
              value={form.next_follow_up_at}
              onChange={(e) => set("next_follow_up_at")(e.target.value)}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Requirement notes">
              <Textarea
                value={form.requirement_notes}
                onChange={(e) => set("requirement_notes")(e.target.value)}
                maxLength={1000}
                rows={3}
              />
            </Field>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {lead ? "Save changes" : "Create lead"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

export function Picker({
  value,
  onChange,
  options,
  placeholder = "Select",
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  return (
    <Select value={value || "__none"} onValueChange={(v) => onChange(v === "__none" ? "" : v)}>
      <SelectTrigger>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__none">{placeholder}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
