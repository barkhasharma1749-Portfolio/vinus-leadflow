ALTER TABLE public.lead_integrations ADD COLUMN IF NOT EXISTS meta_form_id text;
ALTER TABLE public.lead_integrations ADD COLUMN IF NOT EXISTS meta_form_name text;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS external_provider text;
UPDATE public.leads AS l
SET external_provider = i.provider
FROM public.lead_integrations AS i
WHERE l.integration_id = i.id AND l.external_provider IS NULL;

ALTER TABLE public.lead_integrations DROP CONSTRAINT IF EXISTS lead_integrations_status_check;
ALTER TABLE public.lead_integrations ADD CONSTRAINT lead_integrations_status_check
  CHECK (status IN ('not_connected','awaiting_configuration','connected','error'));

CREATE UNIQUE INDEX IF NOT EXISTS leads_provider_external_ref_uniq
  ON public.leads(external_provider, external_ref)
  WHERE external_provider IS NOT NULL AND external_ref IS NOT NULL;