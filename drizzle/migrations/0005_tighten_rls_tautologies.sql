CREATE OR REPLACE FUNCTION public.is_active_member()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND is_active)
$$;

-- Projects: only active team members
DROP POLICY IF EXISTS "Authenticated read projects" ON public.projects;
CREATE POLICY "Active members read projects" ON public.projects FOR SELECT TO authenticated
  USING (public.is_active_member());

-- Campaigns: only roles that work with campaigns
DROP POLICY IF EXISTS "Authenticated read campaigns" ON public.campaigns;
CREATE POLICY "Campaign staff read campaigns" ON public.campaigns FOR SELECT TO authenticated
  USING (public.is_active_member() AND (
    public.is_admin_like()
    OR public.has_role(auth.uid(), 'sales_manager')
    OR public.has_role(auth.uid(), 'marketing')
    OR public.has_perm('import')
  ));

-- Profiles: active members only, and contact columns hidden from the general read
DROP POLICY IF EXISTS "Authenticated can read profiles" ON public.profiles;
CREATE POLICY "Active members read profiles" ON public.profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_active_member());
REVOKE SELECT ON public.profiles FROM authenticated, anon;
GRANT SELECT (id, user_id, full_name, team_role, is_active, avatar_url, created_at, department, manager_id)
  ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS SETOF public.profiles LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT * FROM public.profiles WHERE user_id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.get_team_contacts()
RETURNS TABLE (id uuid, email text, mobile text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.email, p.mobile FROM public.profiles p
  WHERE public.is_admin_like() OR public.has_perm('manage_team') OR p.user_id = auth.uid()
$$;
REVOKE EXECUTE ON FUNCTION public.get_my_profile() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_team_contacts() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.get_my_profile(), public.get_team_contacts(), public.is_active_member() TO authenticated;

-- Leads: written rows must stay within the editor's scope (assignment rules are enforced by the existing trigger)
DROP POLICY IF EXISTS "Update leads" ON public.leads;
CREATE POLICY "Update leads" ON public.leads FOR UPDATE TO authenticated
  USING (public.can_edit_lead(owner_id))
  WITH CHECK (public.can_edit_lead(owner_id) OR public.has_perm('assign'));