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
  DELETE FROM public.user_permissions WHERE profile_id = OLD.id;
  IF OLD.user_id IS NOT NULL THEN DELETE FROM public.user_roles WHERE user_id = OLD.user_id; END IF;
  RETURN OLD;
END; $$;