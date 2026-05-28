CREATE OR REPLACE FUNCTION public.nexora_update_account_profile(
  p_full_name text,
  p_email text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_auth_user_id uuid := auth.uid();
  v_profile_id uuid;
  v_full_name text := trim(p_full_name);
  v_email text := lower(trim(p_email));
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_full_name IS NULL OR length(v_full_name) < 2 THEN
    RAISE EXCEPTION 'Full name must be at least 2 characters';
  END IF;

  IF v_email IS NULL OR v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' THEN
    RAISE EXCEPTION 'Enter a valid email address';
  END IF;

  SELECT id INTO v_profile_id
  FROM public.profiles
  WHERE auth_user_id = v_auth_user_id;

  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM auth.users
    WHERE lower(email) = v_email
      AND id <> v_auth_user_id
  ) OR EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE lower(email) = v_email
      AND auth_user_id <> v_auth_user_id
  ) THEN
    RAISE EXCEPTION 'Email is already in use';
  END IF;

  UPDATE auth.users
  SET
    email = v_email,
    email_verified = CASE WHEN lower(email) = v_email THEN email_verified ELSE false END,
    profile = coalesce(profile, '{}'::jsonb) || jsonb_build_object('name', v_full_name),
    updated_at = now()
  WHERE id = v_auth_user_id;

  UPDATE public.profiles
  SET
    full_name = v_full_name,
    email = v_email,
    updated_at = now()
  WHERE id = v_profile_id;

  INSERT INTO public.audit_logs(actor_user_id, action, entity_type, entity_id, metadata)
  VALUES (v_profile_id, 'account.profile_updated', 'profile', v_profile_id, jsonb_build_object('email', v_email));
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_change_account_password(
  p_current_password text,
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
  v_password_hash text;
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_current_password IS NULL OR length(p_current_password) < 1 THEN
    RAISE EXCEPTION 'Current password is required';
  END IF;

  IF p_new_password IS NULL OR length(p_new_password) < 6 THEN
    RAISE EXCEPTION 'New password must be at least 6 characters';
  END IF;

  SELECT p.id, u.password
    INTO v_profile_id, v_password_hash
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.auth_user_id
  WHERE p.auth_user_id = v_auth_user_id;

  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF v_password_hash IS NULL OR v_password_hash = '' OR v_password_hash <> crypt(p_current_password, v_password_hash) THEN
    RAISE EXCEPTION 'Current password is incorrect';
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

CREATE OR REPLACE FUNCTION public.nexora_delete_account(
  p_password text
)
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
  v_password_hash text;
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_password IS NULL OR length(p_password) < 1 THEN
    RAISE EXCEPTION 'Password is required';
  END IF;

  SELECT p.id, p.role, p.email, u.password
    INTO v_profile_id, v_role, v_email, v_password_hash
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.auth_user_id
  WHERE p.auth_user_id = v_auth_user_id;

  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF v_role = 'super_admin' THEN
    RAISE EXCEPTION 'Super admin accounts cannot be deleted from the dashboard';
  END IF;

  IF v_password_hash IS NULL OR v_password_hash = '' OR v_password_hash <> crypt(p_password, v_password_hash) THEN
    RAISE EXCEPTION 'Password is incorrect';
  END IF;

  INSERT INTO public.audit_logs(actor_user_id, action, entity_type, entity_id, metadata)
  VALUES (v_profile_id, 'account.deleted', 'profile', v_profile_id, jsonb_build_object('email', v_email, 'role', v_role));

  DELETE FROM auth.users
  WHERE id = v_auth_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexora_update_account_profile(text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.nexora_change_account_password(text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.nexora_delete_account(text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.nexora_update_account_profile(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_change_account_password(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_delete_account(text) TO authenticated;
