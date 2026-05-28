CREATE OR REPLACE FUNCTION public.nexora_set_account_password(
  p_new_password text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_auth_user_id uuid := auth.uid();
  v_profile_id uuid;
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_new_password IS NULL OR length(p_new_password) < 6 THEN
    RAISE EXCEPTION 'New password must be at least 6 characters';
  END IF;

  SELECT id INTO v_profile_id
  FROM public.profiles
  WHERE auth_user_id = v_auth_user_id;

  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  UPDATE auth.users
  SET
    password = crypt(p_new_password, gen_salt('bf', 10)),
    updated_at = now()
  WHERE id = v_auth_user_id;

  INSERT INTO public.audit_logs(actor_user_id, action, entity_type, entity_id, metadata)
  VALUES (v_profile_id, 'account.password_changed', 'profile', v_profile_id, '{}'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_delete_account_self()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_auth_user_id uuid := auth.uid();
  v_profile_id uuid;
  v_role text;
  v_email text;
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT p.id, p.role, p.email
    INTO v_profile_id, v_role, v_email
  FROM public.profiles p
  WHERE p.auth_user_id = v_auth_user_id;

  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF v_role = 'admin' THEN
    RAISE EXCEPTION 'Admin accounts cannot be deleted from the dashboard';
  END IF;

  INSERT INTO public.audit_logs(actor_user_id, action, entity_type, entity_id, metadata)
  VALUES (v_profile_id, 'account.deleted', 'profile', v_profile_id, jsonb_build_object('email', v_email, 'role', v_role));

  DELETE FROM auth.users
  WHERE id = v_auth_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexora_set_account_password(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.nexora_delete_account_self() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.nexora_set_account_password(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_delete_account_self() TO authenticated;

ALTER VIEW public.public_certificate_verifications SET (security_invoker = false);

GRANT SELECT ON public.public_certificate_verifications TO anon, authenticated;
