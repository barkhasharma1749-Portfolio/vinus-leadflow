ALTER TABLE public.lead_integrations ADD COLUMN IF NOT EXISTS meta_pages jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE TABLE public.meta_page_credentials (
  integration_id uuid NOT NULL REFERENCES public.lead_integrations(id) ON DELETE CASCADE,
  page_id text NOT NULL,
  page_access_token text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (integration_id, page_id)
);
GRANT ALL ON public.meta_page_credentials TO service_role;
ALTER TABLE public.meta_page_credentials ENABLE ROW LEVEL SECURITY;