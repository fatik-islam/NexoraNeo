CREATE TABLE public.email_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  new_email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (new_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'),
  CHECK (expires_at > created_at)
);

CREATE UNIQUE INDEX idx_email_change_requests_active_profile
  ON public.email_change_requests(profile_id)
  WHERE consumed_at IS NULL AND cancelled_at IS NULL;

CREATE INDEX idx_email_change_requests_auth_user_id ON public.email_change_requests(auth_user_id);
CREATE INDEX idx_email_change_requests_new_email ON public.email_change_requests(lower(new_email));

CREATE TRIGGER email_change_requests_set_updated_at
BEFORE UPDATE ON public.email_change_requests
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.email_change_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users read own email change requests"
ON public.email_change_requests
FOR SELECT
TO authenticated
USING (
  profile_id = public.current_profile_id()
  OR public.has_role(ARRAY['admin'])
);

CREATE OR REPLACE FUNCTION public.nexora_is_account_email_available(
  p_auth_user_id uuid,
  p_email text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_email text := lower(trim(p_email));
BEGIN
  IF v_email IS NULL OR v_email = '' THEN
    RETURN false;
  END IF;

  RETURN NOT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE lower(email) = v_email
      AND id <> p_auth_user_id
  ) AND NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE lower(email) = v_email
      AND auth_user_id <> p_auth_user_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_consume_email_change_request(
  p_token_hash text
)
RETURNS TABLE(profile_id uuid, email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_request public.email_change_requests%ROWTYPE;
  v_email text := lower(trim(p_token_hash));
BEGIN
  IF v_email IS NULL OR length(v_email) < 32 THEN
    RAISE EXCEPTION 'Invalid email verification link';
  END IF;

  SELECT *
    INTO v_request
  FROM public.email_change_requests
  WHERE token_hash = v_email
    AND consumed_at IS NULL
    AND cancelled_at IS NULL
    AND expires_at > now()
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_request.id IS NULL THEN
    RAISE EXCEPTION 'Invalid or expired email verification link';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM auth.users
    WHERE lower(email) = lower(v_request.new_email)
      AND id <> v_request.auth_user_id
  ) OR EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE lower(email) = lower(v_request.new_email)
      AND auth_user_id <> v_request.auth_user_id
  ) THEN
    RAISE EXCEPTION 'Email is already in use';
  END IF;

  UPDATE auth.users
  SET
    email = lower(v_request.new_email),
    email_verified = true,
    updated_at = now()
  WHERE id = v_request.auth_user_id;

  UPDATE public.profiles
  SET
    email = lower(v_request.new_email),
    updated_at = now()
  WHERE id = v_request.profile_id;

  UPDATE public.email_change_requests
  SET
    consumed_at = now(),
    updated_at = now()
  WHERE id = v_request.id;

  INSERT INTO public.audit_logs(actor_user_id, action, entity_type, entity_id, metadata)
  VALUES (
    v_request.profile_id,
    'account.email_change_verified',
    'profile',
    v_request.profile_id,
    jsonb_build_object('email', lower(v_request.new_email))
  );

  RETURN QUERY
  SELECT v_request.profile_id, lower(v_request.new_email);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexora_consume_email_change_request(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.nexora_is_account_email_available(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nexora_consume_email_change_request(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_is_account_email_available(uuid, text) TO authenticated;
