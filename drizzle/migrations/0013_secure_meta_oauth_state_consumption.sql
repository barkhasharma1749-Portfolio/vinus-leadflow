CREATE INDEX IF NOT EXISTS meta_oauth_states_expires_at_idx ON public.meta_oauth_states(expires_at);
CREATE OR REPLACE FUNCTION public.consume_meta_oauth_state(_state_hash text)
RETURNS TABLE (integration_id uuid, created_by uuid, redirect_uri text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  DELETE FROM public.meta_oauth_states AS s
  WHERE s.state_hash = _state_hash AND s.expires_at > now()
  RETURNING s.integration_id, s.created_by, s.redirect_uri;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_meta_oauth_state(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_meta_oauth_state(text) TO service_role;