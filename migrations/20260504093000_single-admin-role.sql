UPDATE public.profiles
SET role = 'admin'
WHERE role = 'super_admin';

DO $$
DECLARE
  v_admin_count integer;
BEGIN
  SELECT count(*) INTO v_admin_count
  FROM public.profiles
  WHERE role = 'admin';

  IF v_admin_count > 1 THEN
    RAISE EXCEPTION 'Expected at most one admin profile, found %', v_admin_count;
  END IF;
END;
$$;

ALTER TABLE public.profiles
DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
ADD CONSTRAINT profiles_role_check
CHECK (role IN ('user', 'facilitator', 'admin'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_single_admin
ON public.profiles (role)
WHERE role = 'admin';

CREATE OR REPLACE FUNCTION public.enforce_single_admin_role()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.role = 'admin' THEN
    IF EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE role = 'admin'
    ) THEN
      RAISE EXCEPTION 'Only one admin profile is allowed';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.role = 'admin' AND (OLD.role IS DISTINCT FROM NEW.role) THEN
    IF EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE role = 'admin'
        AND id <> OLD.id
    ) THEN
      RAISE EXCEPTION 'Only one admin profile is allowed';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_single_admin_guard ON public.profiles;

CREATE TRIGGER profiles_single_admin_guard
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.enforce_single_admin_role();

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

  IF v_role = 'admin' THEN
    RAISE EXCEPTION 'Admin accounts cannot be deleted from the dashboard';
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
