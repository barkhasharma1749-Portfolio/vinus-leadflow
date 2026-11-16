CREATE OR REPLACE FUNCTION public.lead_integrations_after_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.integration_secrets (integration_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;
CREATE TRIGGER lead_integrations_after_insert AFTER INSERT ON public.lead_integrations
  FOR EACH ROW EXECUTE FUNCTION public.lead_integrations_after_insert();
REVOKE EXECUTE ON FUNCTION public.lead_integrations_after_insert() FROM anon, authenticated, public;