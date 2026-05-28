CREATE TABLE public.membership_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  membership_plan_id uuid REFERENCES public.membership_plans(id) ON DELETE SET NULL,
  stripe_customer_id text,
  stripe_subscription_id text NOT NULL UNIQUE,
  stripe_price_id text,
  status text NOT NULL CHECK (status IN ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'paused', 'canceled', 'unpaid')),
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_membership_subscriptions_profile_status
ON public.membership_subscriptions(profile_id, status);

CREATE INDEX idx_membership_subscriptions_customer
ON public.membership_subscriptions(stripe_customer_id);

CREATE TRIGGER membership_subscriptions_updated_at
BEFORE UPDATE ON public.membership_subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.membership_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users read own membership subscriptions"
ON public.membership_subscriptions
FOR SELECT
TO authenticated
USING (
  profile_id = public.current_profile_id()
  OR public.has_role(ARRAY['admin'])
);

CREATE POLICY "admins manage membership subscriptions"
ON public.membership_subscriptions
FOR ALL
TO authenticated
USING (public.has_role(ARRAY['admin']))
WITH CHECK (public.has_role(ARRAY['admin']));
