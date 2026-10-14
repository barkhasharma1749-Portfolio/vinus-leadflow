import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Tables = Database["public"]["Tables"];
export type Lead = Tables["leads"]["Row"];
export type LeadInsert = Tables["leads"]["Insert"];
export type LeadUpdate = Tables["leads"]["Update"];
export type Profile = Tables["profiles"]["Row"];
export type Project = Tables["projects"]["Row"];
export type ProjectInsert = Tables["projects"]["Insert"];
export type Campaign = Tables["campaigns"]["Row"];
export type FollowUp = Tables["follow_ups"]["Row"];
export type FollowUpInsert = Tables["follow_ups"]["Insert"];
export type SiteVisit = Tables["site_visits"]["Row"];
export type SiteVisitInsert = Tables["site_visits"]["Insert"];
export type LeadActivity = Tables["lead_activities"]["Row"];
export type Customer = Tables["customers"]["Row"];

export type LeadRelated = Lead & {
  project: Pick<Project, "id" | "name"> | null;
  owner: Pick<Profile, "id" | "full_name"> | null;
  campaign: Pick<Campaign, "id" | "name"> | null;
};

export type FollowUpRelated = FollowUp & {
  lead: Pick<Lead, "id" | "full_name" | "lead_code" | "mobile" | "status"> | null;
  assignee: Pick<Profile, "id" | "full_name"> | null;
};

export type SiteVisitRelated = SiteVisit & {
  lead: Pick<Lead, "id" | "full_name" | "lead_code" | "mobile"> | null;
  project: Pick<Project, "id" | "name" | "location"> | null;
  salesperson: Pick<Profile, "id" | "full_name"> | null;
};

const LEAD_SELECT =
  "*, project:projects(id,name), owner:profiles!leads_owner_id_fkey(id,full_name), campaign:campaigns(id,name)";

function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

const PROFILE_PUBLIC_COLUMNS = "id,user_id,full_name,team_role,is_active,avatar_url,created_at,department,manager_id,designation";

export type TeamMemberInput = Pick<Profile, "full_name" | "email" | "mobile" | "department" | "designation" | "team_role" | "is_active" | "manager_id">;

function friendly(msg: string): string {
  if (msg.includes("profiles_email_key")) return "A team member with this email already exists.";
  if (msg.includes("row-level")) return "You don't have permission to manage team members.";
  return msg;
}

export async function saveTeamMember(id: string | null, input: TeamMemberInput): Promise<void> {
  const res = id
    ? await supabase.from("profiles").update(input).eq("id", id).select("id")
    : await supabase.from("profiles").insert(input).select("id");
  if (res.error) throw new Error(friendly(res.error.message));
  if (!res.data?.length) throw new Error("You don't have permission to edit this team member.");
}

export async function deleteTeamMember(id: string): Promise<void> {
  const res = await supabase.from("profiles").delete().eq("id", id).select("id");
  if (res.error) throw new Error(friendly(res.error.message));
  if (!res.data?.length) throw new Error("You don't have permission to delete this team member.");
}

/** Team list. Email/mobile are only filled in for callers allowed to see contacts (admin/director/team managers). */
export async function fetchProfiles(): Promise<Profile[]> {
  const rows = unwrap(await supabase.from("profiles").select(PROFILE_PUBLIC_COLUMNS).order("full_name")) as Omit<Profile, "email" | "mobile">[];
  const { data: contacts } = await supabase.rpc("get_team_contacts");
  const byId = new Map((contacts ?? []).map((c) => [c.id, c]));
  return rows.map((r) => ({ ...r, email: byId.get(r.id)?.email ?? "", mobile: byId.get(r.id)?.mobile ?? null }));
}

export async function fetchCurrentProfile(): Promise<Profile | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data } = await supabase.rpc("get_my_profile");
  return (data as Profile[] | null)?.[0] ?? null;
}

export async function fetchMyRoles(): Promise<string[]> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", auth.user.id);
  return (data ?? []).map((r) => r.role as string);
}

export async function fetchProjects(): Promise<Project[]> {
  return unwrap(await supabase.from("projects").select("*").order("name"));
}

export type ProjectWithTeam = Project & { assignee_ids: string[] };

export async function fetchProjectsWithTeam(): Promise<ProjectWithTeam[]> {
  const [projects, links] = await Promise.all([
    fetchProjects(),
    supabase.from("project_assignments").select("project_id,profile_id"),
  ]);
  if (links.error) throw new Error(links.error.message);
  return projects.map((p) => ({
    ...p,
    assignee_ids: (links.data ?? []).filter((l) => l.project_id === p.id).map((l) => l.profile_id),
  }));
}

export async function saveProject(id: string | null, payload: ProjectInsert): Promise<string> {
  if (id) {
    const res = await supabase.from("projects").update(payload).eq("id", id).select("id");
    if (res.error) throw new Error(res.error.message);
    if (!res.data?.length) throw new Error("You don't have permission to edit projects.");
    return id;
  }
  const res = await supabase.from("projects").insert(payload).select("id").single();
  if (res.error) throw new Error(res.error.message.includes("row-level") ? "You don't have permission to add projects." : res.error.message);
  return res.data.id;
}

export async function setProjectAssignees(projectId: string, next: string[], current: string[]): Promise<void> {
  const add = next.filter((x) => !current.includes(x));
  const remove = current.filter((x) => !next.includes(x));
  if (add.length) {
    const r = await supabase.from("project_assignments").insert(add.map((profile_id) => ({ project_id: projectId, profile_id })));
    if (r.error) throw new Error(r.error.message.includes("row-level") ? "Only Admin, Director or Sales Manager can assign projects." : r.error.message);
  }
  if (remove.length) {
    const r = await supabase.from("project_assignments").delete().eq("project_id", projectId).in("profile_id", remove);
    if (r.error) throw new Error(r.error.message);
  }
}

export async function projectLinkCounts(id: string): Promise<{ leads: number; visits: number }> {
  const { data } = await supabase.rpc("project_link_counts", { _project: id });
  const row = (data as { leads: number; visits: number }[] | null)?.[0];
  return { leads: row?.leads ?? 0, visits: row?.visits ?? 0 };
}

export async function deleteProject(id: string): Promise<void> {
  const res = await supabase.from("projects").delete().eq("id", id).select("id");
  if (res.error) throw new Error(res.error.message);
  if (!res.data?.length) throw new Error("You don't have permission to delete this project.");
}

export async function fetchCampaigns(): Promise<Campaign[]> {
  return unwrap(await supabase.from("campaigns").select("*").order("name"));
}

export type LeadFilters = {
  search?: string | undefined;
  status?: string | undefined;
  source?: string | undefined;
  owner?: string | undefined;
  project?: string | undefined;
};

export async function fetchLeads(filters: LeadFilters = {}): Promise<LeadRelated[]> {
  let query = supabase.from("leads").select(LEAD_SELECT).order("created_at", { ascending: false });
  if (filters.status) query = query.eq("status", filters.status as Lead["status"]);
  if (filters.source) query = query.eq("source", filters.source as Lead["source"]);
  if (filters.owner) query = query.eq("owner_id", filters.owner);
  if (filters.project) query = query.eq("project_id", filters.project);
  if (filters.search) {
    const term = `%${filters.search}%`;
    query = query.or(
      `full_name.ilike.${term},mobile.ilike.${term},email.ilike.${term},lead_code.ilike.${term},city.ilike.${term}`,
    );
  }
  return unwrap(await query) as unknown as LeadRelated[];
}

export async function fetchLead(id: string): Promise<LeadRelated> {
  return unwrap(
    await supabase.from("leads").select(LEAD_SELECT).eq("id", id).single(),
  ) as unknown as LeadRelated;
}

export async function createLead(payload: LeadInsert, actorId?: string | null): Promise<Lead> {
  const lead = unwrap(await supabase.from("leads").insert(payload).select("*").single()) as Lead;
  await logActivity(lead.id, "created", "Lead created", `Captured from ${lead.source}.`, actorId);
  return lead;
}

export async function updateLead(id: string, payload: LeadUpdate): Promise<Lead> {
  const res = await supabase.from("leads").update(payload).eq("id", id).select("*");
  if (res.error) throw new Error(`Lead could not be updated: ${res.error.message}`);
  if (!res.data?.length) throw new Error("Lead could not be updated: you don't have edit access to this lead.");
  return res.data[0] as Lead;
}

/** Deletes leads by id. RLS enforces the delete permission; returns how many were actually removed. */
export async function deleteLeads(ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  const res = await supabase.from("leads").delete().in("id", ids).select("id");
  if (res.error) throw new Error(`Lead could not be deleted: ${res.error.message}`);
  return res.data?.length ?? 0;
}

export type MyPermissions = {
  isAdmin: boolean;
  canDelete: boolean;
  canImport: boolean;
  canExport: boolean;
  canEdit: boolean;
  canAssign: boolean;
};

export async function fetchMyPermissions(): Promise<MyPermissions> {
  const [roles, me] = await Promise.all([fetchMyRoles(), fetchCurrentProfile()]);
  const isAdmin = roles.some((r) => r === "admin" || r === "director");
  if (isAdmin) return { isAdmin, canDelete: true, canImport: true, canExport: true, canEdit: true, canAssign: true };
  if (!me) return { isAdmin, canDelete: false, canImport: false, canExport: false, canEdit: false, canAssign: false };
  const { data } = await supabase.from("user_permissions").select("*").eq("profile_id", me.id).maybeSingle();
  return {
    isAdmin,
    canDelete: !!data?.can_delete,
    canImport: !!data?.can_import,
    canExport: !!data?.can_export,
    canEdit: !!data && data.edit_scope !== "none",
    canAssign: !!data?.can_assign,
  };
}

export async function changeLeadStatus(
  id: string,
  status: Lead["status"],
  actorId?: string | null,
): Promise<void> {
  const res = await supabase.from("leads").update({ status }).eq("id", id);
  if (res.error) throw new Error(res.error.message);
  await logActivity(id, "status_change", `Status changed to ${status.replace(/_/g, " ")}`, null, actorId);
}

export async function assignLead(id: string, ownerId: string, actorId?: string | null): Promise<void> {
  const res = await supabase.from("leads").update({ owner_id: ownerId }).eq("id", id);
  if (res.error) throw new Error(res.error.message);
  await logActivity(id, "assignment", "Lead reassigned", null, actorId);
}

export async function logActivity(
  leadId: string,
  type: Database["public"]["Enums"]["activity_type"],
  title: string,
  body?: string | null,
  actorId?: string | null,
): Promise<void> {
  await supabase.from("lead_activities").insert({
    lead_id: leadId,
    type,
    title,
    body: body ?? null,
    actor_id: actorId ?? null,
  });
}

export async function fetchActivities(leadId: string): Promise<(LeadActivity & { actor: Pick<Profile, "full_name"> | null })[]> {
  return unwrap(
    await supabase
      .from("lead_activities")
      .select("*, actor:profiles(full_name)")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false }),
  ) as unknown as (LeadActivity & { actor: Pick<Profile, "full_name"> | null })[];
}

const FOLLOWUP_SELECT =
  "*, lead:leads(id,full_name,lead_code,mobile,status), assignee:profiles!follow_ups_assigned_to_fkey(id,full_name)";

export async function fetchFollowUps(leadId?: string): Promise<FollowUpRelated[]> {
  let query = supabase.from("follow_ups").select(FOLLOWUP_SELECT).order("due_at", { ascending: true });
  if (leadId) query = query.eq("lead_id", leadId);
  return unwrap(await query) as unknown as FollowUpRelated[];
}

export async function createFollowUp(payload: FollowUpInsert): Promise<void> {
  const res = await supabase.from("follow_ups").insert(payload);
  if (res.error) throw new Error(res.error.message);
  await supabase.from("leads").update({ next_follow_up_at: payload.due_at }).eq("id", payload.lead_id);
  await logActivity(payload.lead_id, "follow_up", "Follow-up scheduled", payload.notes ?? null, payload.assigned_to);
}

export async function completeFollowUp(id: string, outcome: string): Promise<void> {
  const now = new Date().toISOString();
  const row = unwrap(
    await supabase
      .from("follow_ups")
      .update({ status: "completed", completed_at: now, outcome })
      .eq("id", id)
      .select("*")
      .single(),
  ) as FollowUp;
  await supabase.from("leads").update({ last_contacted_at: now }).eq("id", row.lead_id);
  await logActivity(row.lead_id, "follow_up", "Follow-up completed", outcome, row.assigned_to);
}

export async function updateFollowUpStatus(id: string, status: FollowUp["status"], dueAt?: string): Promise<void> {
  const payload: Tables["follow_ups"]["Update"] = { status };
  if (dueAt) payload.due_at = dueAt;
  const res = await supabase.from("follow_ups").update(payload).eq("id", id);
  if (res.error) throw new Error(res.error.message);
}

export async function updateFollowUp(id: string, payload: Tables["follow_ups"]["Update"], actorId?: string | null): Promise<void> {
  const res = await supabase.from("follow_ups").update(payload).eq("id", id).select("lead_id");
  if (res.error) throw new Error(`Unable to update follow-up: ${res.error.message}`);
  if (!res.data?.length) throw new Error("Unable to update follow-up: you don't have access to this follow-up.");
  const leadId = res.data[0]!.lead_id;
  if (payload.status === "completed") await supabase.from("leads").update({ last_contacted_at: new Date().toISOString() }).eq("id", leadId);
  await logActivity(leadId, "follow_up", payload.status === "completed" ? "Follow-up completed" : "Follow-up updated", payload.outcome ?? payload.notes ?? null, actorId);
}

export async function deleteFollowUp(id: string): Promise<void> {
  const res = await supabase.from("follow_ups").delete().eq("id", id).select("id");
  if (res.error) throw new Error(`Unable to delete follow-up: ${res.error.message}`);
  if (!res.data?.length) throw new Error("Unable to delete follow-up: you don't have access to this follow-up.");
}

const VISIT_SELECT =
  "*, lead:leads(id,full_name,lead_code,mobile), project:projects(id,name,location), salesperson:profiles!site_visits_salesperson_id_fkey(id,full_name)";

export async function fetchSiteVisits(leadId?: string): Promise<SiteVisitRelated[]> {
  let query = supabase.from("site_visits").select(VISIT_SELECT).order("visit_at", { ascending: false });
  if (leadId) query = query.eq("lead_id", leadId);
  return unwrap(await query) as unknown as SiteVisitRelated[];
}

export async function createSiteVisit(payload: SiteVisitInsert): Promise<void> {
  const res = await supabase.from("site_visits").insert(payload);
  if (res.error) throw new Error(res.error.message);
  await supabase.from("leads").update({ status: "site_visit_planned" }).eq("id", payload.lead_id);
  await logActivity(payload.lead_id, "site_visit", "Site visit scheduled", null, payload.salesperson_id);
}

export async function updateSiteVisit(
  id: string,
  payload: Tables["site_visits"]["Update"],
  activity?: { title: string; body?: string | null; actorId?: string | null },
): Promise<void> {
  const res = await supabase.from("site_visits").update(payload).eq("id", id).select("lead_id");
  if (res.error) throw new Error(`Unable to update site visit: ${res.error.message}`);
  if (!res.data?.length) throw new Error("Unable to update site visit: you don't have access to this visit.");
  if (activity) await logActivity(res.data[0]!.lead_id, "site_visit", activity.title, activity.body ?? null, activity.actorId);
}

export async function deleteSiteVisit(id: string): Promise<void> {
  const res = await supabase.from("site_visits").delete().eq("id", id).select("id");
  if (res.error) throw new Error(`Unable to delete site visit: ${res.error.message}`);
  if (!res.data?.length) throw new Error("Unable to delete site visit: you don't have access to this visit.");
}

export async function upsertProject(payload: ProjectInsert & { id?: string }): Promise<void> {
  const res = payload.id
    ? await supabase.from("projects").update(payload).eq("id", payload.id)
    : await supabase.from("projects").insert(payload);
  if (res.error) throw new Error(res.error.message);
}

export async function fetchCustomers(): Promise<(Customer & { project: Pick<Project, "name"> | null })[]> {
  return unwrap(
    await supabase.from("customers").select("*, project:projects(name)").order("created_at", { ascending: false }),
  ) as unknown as (Customer & { project: Pick<Project, "name"> | null })[];
}
