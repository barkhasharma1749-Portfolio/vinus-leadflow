ALTER TYPE public.lead_source ADD VALUE IF NOT EXISTS 'facebook_ads';
ALTER TYPE public.lead_source ADD VALUE IF NOT EXISTS 'instagram_ads';

CREATE TABLE public.lead_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL CHECK (provider IN ('meta','google_ads','website','webhook','automation','crm')),
  name text NOT NULL,
  source text NOT NULL DEFAULT 'website',
  enabled boolean NOT NULL DEFAULT true,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  default_owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  field_mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
  public_token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(18), 'hex'),
  status text NOT NULL DEFAULT 'not_connected' CHECK (status IN ('not_connected','connected','error')),
  meta_page_id text,
  last_success_at timestamptz,
  last_error text,
  last_error_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lead_integrations TO authenticated;
GRANT ALL ON public.lead_integrations TO service_role;
ALTER TABLE public.lead_integrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage integrations" ON public.lead_integrations FOR ALL TO authenticated
  USING (public.is_admin_like()) WITH CHECK (public.is_admin_like());
CREATE TRIGGER lead_integrations_touch BEFORE UPDATE ON public.lead_integrations FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Server-only credentials: no grants to app users at all
CREATE TABLE public.integration_secrets (
  integration_id uuid PRIMARY KEY REFERENCES public.lead_integrations(id) ON DELETE CASCADE,
  webhook_secret text NOT NULL DEFAULT encode(gen_random_bytes(24), 'hex'),
  meta_app_secret text,
  meta_page_token text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.integration_secrets TO service_role;
ALTER TABLE public.integration_secrets ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.integration_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid REFERENCES public.lead_integrations(id) ON DELETE CASCADE,
  provider text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  external_id text,
  status text NOT NULL CHECK (status IN ('success','failed','duplicate','test')),
  error text,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  retry_count int NOT NULL DEFAULT 0,
  payload jsonb
);
CREATE INDEX integration_events_recent_idx ON public.integration_events(received_at DESC);
GRANT SELECT ON public.integration_events TO authenticated;
GRANT ALL ON public.integration_events TO service_role;
ALTER TABLE public.integration_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read integration events" ON public.integration_events FOR SELECT TO authenticated USING (public.is_admin_like());
REVOKE SELECT (payload) ON public.integration_events FROM authenticated;
REVOKE SELECT ON public.integration_events FROM authenticated;
GRANT SELECT (id, integration_id, provider, received_at, external_id, status, error, lead_id, retry_count) ON public.integration_events TO authenticated;

ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS integration_id uuid REFERENCES public.lead_integrations(id) ON DELETE SET NULL;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS possible_duplicate_of uuid REFERENCES public.leads(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS leads_integration_external_uniq ON public.leads(integration_id, external_ref)
  WHERE integration_id IS NOT NULL AND external_ref IS NOT NULL;