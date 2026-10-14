ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS designation text;
UPDATE public.profiles SET department = CASE team_role
  WHEN 'sales_manager' THEN 'Sales' WHEN 'sales_executive' THEN 'Sales' WHEN 'marketing' THEN 'Marketing'
  WHEN 'hr' THEN 'HR' ELSE 'Management' END WHERE department IS NULL;
UPDATE public.profiles SET designation = CASE team_role
  WHEN 'admin' THEN 'CRM Administrator' WHEN 'director' THEN 'Director' WHEN 'sales_manager' THEN 'Sales Manager'
  WHEN 'sales_executive' THEN 'Sales Executive' WHEN 'marketing' THEN 'Marketing Executive' WHEN 'hr' THEN 'HR Executive' END
  WHERE designation IS NULL;
GRANT SELECT (designation) ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.profiles_validate()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.email := lower(trim(NEW.email));
  IF NEW.full_name IS NULL OR trim(NEW.full_name) = '' THEN RAISE EXCEPTION 'Full name is required'; END IF;
  IF NEW.email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'Please enter a valid email address'; END IF;
  IF NEW.manager_id IS NOT NULL AND NEW.manager_id = NEW.id THEN RAISE EXCEPTION 'A team member cannot report to themselves'; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER profiles_validate BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.profiles_validate();

CREATE OR REPLACE FUNCTION public.profiles_delete_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE nl int; nf int; nv int;
BEGIN
  SELECT count(*) INTO nl FROM public.leads WHERE owner_id = OLD.id OR created_by = OLD.id;
  SELECT count(*) INTO nf FROM public.follow_ups WHERE assigned_to = OLD.id OR created_by = OLD.id;
  SELECT count(*) INTO nv FROM public.site_visits WHERE salesperson_id = OLD.id OR created_by = OLD.id;
  IF nl + nf + nv > 0 OR EXISTS (SELECT 1 FROM public.customers WHERE owner_id = OLD.id)
     OR EXISTS (SELECT 1 FROM public.lead_activities WHERE actor_id = OLD.id) THEN
    RAISE EXCEPTION 'This team member has CRM history (% leads, % follow-ups, % site visits). Reassign their records or deactivate them instead.', nl, nf, nv;
  END IF;
  UPDATE public.profiles SET manager_id = NULL WHERE manager_id = OLD.id;
  RETURN OLD;
END; $$;
CREATE TRIGGER profiles_delete_guard BEFORE DELETE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.profiles_delete_guard();