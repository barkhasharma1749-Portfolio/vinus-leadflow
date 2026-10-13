ALTER TYPE public.project_status ADD VALUE IF NOT EXISTS 'completed';
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS city text, ADD COLUMN IF NOT EXISTS state text, ADD COLUMN IF NOT EXISTS amenities text;

CREATE TABLE public.project_assignments (
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, profile_id)
);
GRANT SELECT, INSERT, DELETE ON public.project_assignments TO authenticated;
GRANT ALL ON public.project_assignments TO service_role;
ALTER TABLE public.project_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active members read project assignments" ON public.project_assignments FOR SELECT TO authenticated
  USING (public.is_active_member());
CREATE POLICY "Managers add project assignments" ON public.project_assignments FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_like() OR public.has_role(auth.uid(),'sales_manager'));
CREATE POLICY "Managers remove project assignments" ON public.project_assignments FOR DELETE TO authenticated
  USING (public.is_admin_like() OR public.has_role(auth.uid(),'sales_manager'));

-- Block deleting projects that still have leads or site visits
CREATE OR REPLACE FUNCTION public.projects_delete_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE nl int; nv int;
BEGIN
  SELECT count(*) INTO nl FROM public.leads WHERE project_id = OLD.id;
  SELECT count(*) INTO nv FROM public.site_visits WHERE project_id = OLD.id;
  IF nl > 0 OR nv > 0 THEN
    RAISE EXCEPTION 'This project is linked to % lead(s) and % site visit(s). Move them to another project before deleting.', nl, nv;
  END IF;
  RETURN OLD;
END; $$;
CREATE TRIGGER projects_delete_guard BEFORE DELETE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.projects_delete_guard();

CREATE OR REPLACE FUNCTION public.project_link_counts(_project uuid)
RETURNS TABLE (leads int, visits int) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (SELECT count(*)::int FROM public.leads WHERE project_id = _project),
         (SELECT count(*)::int FROM public.site_visits WHERE project_id = _project)
  WHERE public.is_active_member()
$$;
REVOKE EXECUTE ON FUNCTION public.project_link_counts(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.project_link_counts(uuid) TO authenticated;