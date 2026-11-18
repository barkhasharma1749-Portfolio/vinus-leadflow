ALTER TABLE public.lead_integrations ADD COLUMN IF NOT EXISTS meta_app_id text;
ALTER TABLE public.lead_integrations ADD COLUMN IF NOT EXISTS meta_api_tested_at timestamptz;
ALTER TABLE public.lead_integrations ADD COLUMN IF NOT EXISTS meta_webhook_verified_at timestamptz;
ALTER TABLE public.integration_secrets ADD COLUMN IF NOT EXISTS meta_user_token text;

CREATE TABLE public.meta_oauth_states (
  state_hash text PRIMARY KEY,
  integration_id uuid NOT NULL REFERENCES public.lead_integrations(id) ON DELETE CASCADE,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  redirect_uri text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.meta_oauth_states TO service_role;
ALTER TABLE public.meta_oauth_states ENABLE ROW LEVEL SECURITY;