-- ===== profile extensions =====
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS department text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS manager_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.follow_ups ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.site_visits ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.site_visits ADD COLUMN IF NOT EXISTS notes text;

-- ===== permissions table =====
CREATE TABLE public.user_permissions (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  view_scope text NOT NULL DEFAULT 'assigned' CHECK (view_scope IN ('all','team','assigned','none')),
  edit_scope text NOT NULL DEFAULT 'assigned' CHECK (edit_scope IN ('all','team','assigned','none')),
  can_assign boolean NOT NULL DEFAULT false,
  can_delete boolean NOT NULL DEFAULT false,
  can_import boolean NOT NULL DEFAULT false,
  can_export boolean NOT NULL DEFAULT false,
  can_manage_team boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_permissions TO authenticated;
GRANT ALL ON public.user_permissions TO service_role;
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;

-- ===== helper functions =====
CREATE OR REPLACE FUNCTION public.is_admin_like()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin','director'))
$$;

CREATE OR REPLACE FUNCTION public.can_view_all_leads()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_admin_like()
    OR EXISTS (SELECT 1 FROM public.user_permissions up WHERE up.profile_id = public.current_profile_id() AND up.view_scope = 'all')
$$;

CREATE OR REPLACE FUNCTION public.lead_scope_allows(_owner uuid, _scope text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := public.current_profile_id();
BEGIN
  IF _scope = 'all' THEN RETURN true; END IF;
  IF me IS NULL OR _scope = 'none' OR _scope IS NULL THEN RETURN false; END IF;
  IF _owner = me THEN RETURN true; END IF;
  IF _scope = 'team' THEN
    RETURN EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _owner AND p.manager_id = me);
  END IF;
  RETURN false;
END; $$;

CREATE OR REPLACE FUNCTION public.can_view_lead(_owner uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE s text;
BEGIN
  IF public.is_admin_like() THEN RETURN true; END IF;
  SELECT view_scope INTO s FROM public.user_permissions WHERE profile_id = public.current_profile_id();
  RETURN public.lead_scope_allows(_owner, COALESCE(s,'assigned'));
END; $$;

CREATE OR REPLACE FUNCTION public.can_edit_lead(_owner uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE s text;
BEGIN
  IF public.is_admin_like() THEN RETURN true; END IF;
  SELECT edit_scope INTO s FROM public.user_permissions WHERE profile_id = public.current_profile_id();
  RETURN public.lead_scope_allows(_owner, COALESCE(s,'assigned'));
END; $$;

CREATE OR REPLACE FUNCTION public.has_perm(_perm text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.user_permissions%ROWTYPE;
BEGIN
  IF public.is_admin_like() THEN RETURN true; END IF;
  SELECT * INTO r FROM public.user_permissions WHERE profile_id = public.current_profile_id();
  IF r.profile_id IS NULL THEN RETURN false; END IF;
  RETURN CASE _perm
    WHEN 'assign' THEN r.can_assign
    WHEN 'delete' THEN r.can_delete
    WHEN 'import' THEN r.can_import
    WHEN 'export' THEN r.can_export
    WHEN 'manage_team' THEN r.can_manage_team
    ELSE false END;
END; $$;

CREATE OR REPLACE FUNCTION public.apply_role_default_permissions(_profile uuid, _role public.app_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.user_permissions AS up (profile_id, view_scope, edit_scope, can_assign, can_delete, can_import, can_export, can_manage_team)
  VALUES (
    _profile,
    CASE _role WHEN 'admin' THEN 'all' WHEN 'director' THEN 'all' WHEN 'sales_manager' THEN 'team' WHEN 'marketing' THEN 'all' WHEN 'hr' THEN 'none' ELSE 'assigned' END,
    CASE _role WHEN 'admin' THEN 'all' WHEN 'director' THEN 'all' WHEN 'sales_manager' THEN 'team' WHEN 'marketing' THEN 'none' WHEN 'hr' THEN 'none' ELSE 'assigned' END,
    _role IN ('admin','director','sales_manager'),
    _role IN ('admin','director'),
    _role IN ('admin','director','sales_manager','marketing'),
    _role IN ('admin','director','sales_manager','marketing'),
    _role IN ('admin','director')
  )
  ON CONFLICT (profile_id) DO UPDATE SET
    view_scope = EXCLUDED.view_scope, edit_scope = EXCLUDED.edit_scope,
    can_assign = EXCLUDED.can_assign, can_delete = EXCLUDED.can_delete,
    can_import = EXCLUDED.can_import, can_export = EXCLUDED.can_export,
    can_manage_team = EXCLUDED.can_manage_team, updated_at = now();
END; $$;

-- backfill defaults for existing members
SELECT public.apply_role_default_permissions(p.id, p.team_role) FROM public.profiles p;
-- sales executives report to the sales manager in the demo team
UPDATE public.profiles SET manager_id = (SELECT id FROM public.profiles WHERE team_role = 'sales_manager' ORDER BY created_at LIMIT 1)
WHERE team_role = 'sales_executive' AND manager_id IS NULL;

-- ===== profile triggers =====
CREATE OR REPLACE FUNCTION public.profiles_after_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.apply_role_default_permissions(NEW.id, NEW.team_role);
  RETURN NEW;
END; $$;
CREATE TRIGGER profiles_after_insert AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.profiles_after_insert();

CREATE OR REPLACE FUNCTION public.profiles_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF (NEW.team_role IS DISTINCT FROM OLD.team_role
      OR NEW.is_active IS DISTINCT FROM OLD.is_active
      OR NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.email IS DISTINCT FROM OLD.email)
     AND NOT public.is_admin_like() THEN
    RAISE EXCEPTION 'Only Admin or Director can change role, status or login email';
  END IF;
  IF NEW.manager_id IS DISTINCT FROM OLD.manager_id AND NOT (public.is_admin_like() OR public.has_perm('manage_team')) THEN
    RAISE EXCEPTION 'You cannot change reporting managers';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER profiles_guard BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.profiles_guard();

CREATE OR REPLACE FUNCTION public.profiles_role_sync()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.team_role IS DISTINCT FROM OLD.team_role THEN
    PERFORM public.apply_role_default_permissions(NEW.id, NEW.team_role);
    IF NEW.user_id IS NOT NULL THEN
      DELETE FROM public.user_roles WHERE user_id = NEW.user_id;
      INSERT INTO public.user_roles (user_id, role) VALUES (NEW.user_id, NEW.team_role);
    END IF;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER profiles_role_sync AFTER UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.profiles_role_sync();

-- ===== profile & permission policies =====
DROP POLICY IF EXISTS "Admins manage profiles" ON public.profiles;
CREATE POLICY "Team managers insert profiles" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_like() OR public.has_perm('manage_team'));
CREATE POLICY "Team managers update profiles" ON public.profiles FOR UPDATE TO authenticated
  USING (public.is_admin_like() OR public.has_perm('manage_team'));
CREATE POLICY "Admins delete profiles" ON public.profiles FOR DELETE TO authenticated
  USING (public.is_admin_like() AND user_id IS DISTINCT FROM auth.uid());

CREATE POLICY "Read permissions" ON public.user_permissions FOR SELECT TO authenticated
  USING (public.is_admin_like() OR public.has_perm('manage_team') OR profile_id = public.current_profile_id());
CREATE POLICY "Admins write permissions" ON public.user_permissions FOR ALL TO authenticated
  USING (public.is_admin_like()) WITH CHECK (public.is_admin_like());

-- ===== leads =====
DROP POLICY IF EXISTS "Read leads" ON public.leads;
DROP POLICY IF EXISTS "Insert leads" ON public.leads;
DROP POLICY IF EXISTS "Update leads" ON public.leads;
DROP POLICY IF EXISTS "Delete leads" ON public.leads;
CREATE POLICY "Read leads" ON public.leads FOR SELECT TO authenticated USING (public.can_view_lead(owner_id));
CREATE POLICY "Insert leads" ON public.leads FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_like() OR public.has_perm('import')
    OR EXISTS (SELECT 1 FROM public.user_permissions up WHERE up.profile_id = public.current_profile_id() AND up.edit_scope <> 'none'));
CREATE POLICY "Update leads" ON public.leads FOR UPDATE TO authenticated
  USING (public.can_edit_lead(owner_id)) WITH CHECK (true);
CREATE POLICY "Delete leads" ON public.leads FOR DELETE TO authenticated
  USING (public.has_perm('delete') AND public.can_view_lead(owner_id));

CREATE OR REPLACE FUNCTION public.leads_assignment_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := public.current_profile_id(); scope text;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.owner_id IS NOT DISTINCT FROM OLD.owner_id THEN RETURN NEW; END IF;
  IF NEW.owner_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = NEW.owner_id AND is_active) THEN
    RAISE EXCEPTION 'Leads cannot be assigned to a deactivated or unknown team member';
  END IF;
  IF TG_OP = 'INSERT' AND (NEW.owner_id IS NULL OR NEW.owner_id = me) THEN RETURN NEW; END IF;
  IF public.is_admin_like() THEN RETURN NEW; END IF;
  IF NOT public.has_perm('assign') THEN
    RAISE EXCEPTION 'You do not have permission to assign leads';
  END IF;
  SELECT view_scope INTO scope FROM public.user_permissions WHERE profile_id = me;
  IF scope = 'team' AND NEW.owner_id IS NOT NULL AND NEW.owner_id <> me
     AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = NEW.owner_id AND manager_id = me) THEN
    RAISE EXCEPTION 'You can only assign leads within your team';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER leads_assignment_guard BEFORE INSERT OR UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.leads_assignment_guard();

-- ===== activities =====
DROP POLICY IF EXISTS "Read activities" ON public.lead_activities;
DROP POLICY IF EXISTS "Insert activities" ON public.lead_activities;
CREATE POLICY "Read activities" ON public.lead_activities FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND public.can_view_lead(l.owner_id)));
CREATE POLICY "Insert activities" ON public.lead_activities FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND public.can_view_lead(l.owner_id)));

-- ===== follow ups =====
DROP POLICY IF EXISTS "Read follow_ups" ON public.follow_ups;
DROP POLICY IF EXISTS "Write follow_ups" ON public.follow_ups;
CREATE POLICY "Read follow_ups" ON public.follow_ups FOR SELECT TO authenticated
  USING (assigned_to = public.current_profile_id()
    OR EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND public.can_view_lead(l.owner_id)));
CREATE POLICY "Write follow_ups" ON public.follow_ups FOR ALL TO authenticated
  USING (assigned_to = public.current_profile_id()
    OR EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND public.can_edit_lead(l.owner_id)))
  WITH CHECK (assigned_to = public.current_profile_id()
    OR EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND public.can_edit_lead(l.owner_id)));

-- ===== site visits =====
DROP POLICY IF EXISTS "Read site_visits" ON public.site_visits;
DROP POLICY IF EXISTS "Write site_visits" ON public.site_visits;
CREATE POLICY "Read site_visits" ON public.site_visits FOR SELECT TO authenticated
  USING (salesperson_id = public.current_profile_id()
    OR EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND public.can_view_lead(l.owner_id)));
CREATE POLICY "Write site_visits" ON public.site_visits FOR ALL TO authenticated
  USING (salesperson_id = public.current_profile_id()
    OR EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND public.can_edit_lead(l.owner_id)))
  WITH CHECK (salesperson_id = public.current_profile_id()
    OR EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND public.can_edit_lead(l.owner_id)));

-- ===== customers =====
DROP POLICY IF EXISTS "Read customers" ON public.customers;
DROP POLICY IF EXISTS "Write customers" ON public.customers;
CREATE POLICY "Read customers" ON public.customers FOR SELECT TO authenticated USING (public.can_view_lead(owner_id));
CREATE POLICY "Write customers" ON public.customers FOR ALL TO authenticated
  USING (public.can_edit_lead(owner_id)) WITH CHECK (public.can_edit_lead(owner_id));

-- ===== projects & campaigns =====
DROP POLICY IF EXISTS "Staff write projects" ON public.projects;
CREATE POLICY "Staff write projects" ON public.projects FOR ALL TO authenticated
  USING (public.is_admin_like() OR public.has_role(auth.uid(),'sales_manager') OR public.has_role(auth.uid(),'marketing'))
  WITH CHECK (public.is_admin_like() OR public.has_role(auth.uid(),'sales_manager') OR public.has_role(auth.uid(),'marketing'));
DROP POLICY IF EXISTS "Staff write campaigns" ON public.campaigns;
CREATE POLICY "Staff write campaigns" ON public.campaigns FOR ALL TO authenticated
  USING (public.is_admin_like() OR public.has_role(auth.uid(),'sales_manager') OR public.has_role(auth.uid(),'marketing'))
  WITH CHECK (public.is_admin_like() OR public.has_role(auth.uid(),'sales_manager') OR public.has_role(auth.uid(),'marketing'));

-- lead lookup by mobile for import duplicate detection (only returns rows caller may see)
CREATE INDEX IF NOT EXISTS leads_mobile_idx ON public.leads(mobile);