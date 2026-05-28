CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE public.membership_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  price numeric(10,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  billing_period text NOT NULL CHECK (billing_period IN ('free', 'monthly', 'annual')),
  included_sessions integer NOT NULL DEFAULT 0 CHECK (included_sessions >= 0),
  discount_percent integer NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
  mentoring_sessions integer NOT NULL DEFAULT 0 CHECK (mentoring_sessions >= 0),
  description text NOT NULL,
  stripe_price_id text,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'facilitator', 'admin', 'super_admin')),
  avatar_url text,
  membership_plan_id uuid REFERENCES public.membership_plans(id) ON DELETE SET NULL,
  membership_status text NOT NULL DEFAULT 'free' CHECK (membership_status IN ('free', 'active', 'past_due', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.facilitators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  name text NOT NULL,
  title text NOT NULL,
  bio text NOT NULL,
  expertise_tags text[] NOT NULL DEFAULT '{}',
  avatar_url text,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.session_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  description text NOT NULL
);

CREATE TABLE public.session_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.session_categories(id) ON DELETE RESTRICT,
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text NOT NULL,
  learning_objectives text[] NOT NULL DEFAULT '{}',
  duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
  pd_hours numeric(4,1) NOT NULL CHECK (pd_hours > 0),
  base_price numeric(10,2) NOT NULL CHECK (base_price >= 0),
  stripe_price_id text,
  delivery_modes text[] NOT NULL DEFAULT '{}',
  certificate_eligible boolean NOT NULL DEFAULT true,
  max_attendees_default integer NOT NULL CHECK (max_attendees_default > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.session_instances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_template_id uuid NOT NULL REFERENCES public.session_templates(id) ON DELETE CASCADE,
  facilitator_id uuid REFERENCES public.facilitators(id) ON DELETE SET NULL,
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  timezone text NOT NULL DEFAULT 'Australia/Melbourne',
  delivery_mode text NOT NULL CHECK (delivery_mode IN ('online', 'in_person', 'hybrid')),
  location text,
  meeting_url text,
  capacity integer NOT NULL CHECK (capacity > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_time > start_time)
);

CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_instance_id uuid NOT NULL REFERENCES public.session_instances(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment', 'confirmed', 'cancelled', 'refunded', 'attended', 'no_show', 'completed')),
  price_paid numeric(10,2) NOT NULL DEFAULT 0 CHECK (price_paid >= 0),
  currency text NOT NULL DEFAULT 'aud',
  stripe_checkout_session_id text UNIQUE,
  stripe_payment_intent_id text,
  booked_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  UNIQUE (user_id, session_instance_id)
);

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount numeric(10,2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'aud',
  provider text NOT NULL DEFAULT 'stripe' CHECK (provider = 'stripe'),
  provider_payment_id text NOT NULL,
  provider_event_id text,
  status text NOT NULL CHECK (status IN ('unpaid', 'paid', 'failed', 'refunded', 'partial_refund')),
  raw_event jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_payment_id, status)
);

CREATE TABLE public.stripe_webhook_events (
  id text PRIMARY KEY,
  type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_instance_id uuid NOT NULL REFERENCES public.session_instances(id) ON DELETE CASCADE,
  marked_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL CHECK (status IN ('attended', 'no_show', 'partial')),
  notes text,
  marked_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.certificate_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  html_template text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  session_instance_id uuid NOT NULL REFERENCES public.session_instances(id) ON DELETE CASCADE,
  certificate_number text NOT NULL UNIQUE,
  verification_code text NOT NULL UNIQUE,
  pdf_url text,
  pdf_key text,
  status text NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'revoked')),
  issued_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_instance_id uuid NOT NULL REFERENCES public.session_instances(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.session_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_instance_id uuid NOT NULL REFERENCES public.session_instances(id) ON DELETE CASCADE,
  uploaded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text NOT NULL,
  file_url text NOT NULL,
  file_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_auth_user_id ON public.profiles(auth_user_id);
CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_session_templates_category_status ON public.session_templates(category_id, status);
CREATE INDEX idx_session_instances_template_start ON public.session_instances(session_template_id, start_time);
CREATE INDEX idx_session_instances_status_start ON public.session_instances(status, start_time);
CREATE INDEX idx_bookings_user_status ON public.bookings(user_id, status);
CREATE INDEX idx_bookings_instance_status ON public.bookings(session_instance_id, status);
CREATE INDEX idx_bookings_checkout_session ON public.bookings(stripe_checkout_session_id);
CREATE INDEX idx_payments_user_created ON public.payments(user_id, created_at DESC);
CREATE INDEX idx_attendance_instance ON public.attendance_records(session_instance_id);
CREATE INDEX idx_certificates_verification_code ON public.certificates(verification_code);
CREATE INDEX idx_reviews_public ON public.reviews(is_public, created_at DESC);
CREATE INDEX idx_audit_logs_actor_created ON public.audit_logs(actor_user_id, created_at DESC);

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER session_templates_updated_at BEFORE UPDATE ON public.session_templates FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER session_instances_updated_at BEFORE UPDATE ON public.session_instances FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_profile_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT role FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.has_role(required_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE(public.current_profile_role() = ANY(required_roles), false);
$$;

CREATE OR REPLACE FUNCTION public.can_issue_certificate(target_booking_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.bookings b
    JOIN public.attendance_records ar ON ar.booking_id = b.id AND ar.status = 'attended'
    JOIN public.session_instances si ON si.id = b.session_instance_id AND si.status = 'completed'
    JOIN public.session_templates st ON st.id = si.session_template_id AND st.certificate_eligible = true
    WHERE b.id = target_booking_id
      AND b.status IN ('confirmed', 'attended', 'completed')
  );
$$;

CREATE VIEW public.public_certificate_verifications
WITH (security_invoker = true)
AS
SELECT
  c.verification_code,
  c.certificate_number,
  c.status,
  c.issued_at,
  p.full_name AS participant_name,
  st.title AS session_title,
  st.pd_hours,
  si.end_time AS completion_date,
  f.name AS facilitator_name
FROM public.certificates c
JOIN public.profiles p ON p.id = c.user_id
JOIN public.session_instances si ON si.id = c.session_instance_id
JOIN public.session_templates st ON st.id = si.session_template_id
LEFT JOIN public.facilitators f ON f.id = si.facilitator_id;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilitators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_instances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificate_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles self read" ON public.profiles FOR SELECT TO authenticated USING (auth_user_id = auth.uid() OR public.has_role(ARRAY['admin','super_admin']));
CREATE POLICY "profiles self insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth_user_id = auth.uid());
CREATE POLICY "profiles self update" ON public.profiles FOR UPDATE TO authenticated USING (auth_user_id = auth.uid() OR public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (auth_user_id = auth.uid() OR public.has_role(ARRAY['admin','super_admin']));

CREATE POLICY "public active membership plans" ON public.membership_plans FOR SELECT USING (is_active OR public.has_role(ARRAY['admin','super_admin']));
CREATE POLICY "admins manage membership plans" ON public.membership_plans FOR ALL TO authenticated USING (public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['admin','super_admin']));

CREATE POLICY "public active facilitators" ON public.facilitators FOR SELECT USING (is_active OR public.has_role(ARRAY['admin','super_admin']));
CREATE POLICY "admins manage facilitators" ON public.facilitators FOR ALL TO authenticated USING (public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['admin','super_admin']));

CREATE POLICY "public categories" ON public.session_categories FOR SELECT USING (true);
CREATE POLICY "admins manage categories" ON public.session_categories FOR ALL TO authenticated USING (public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['admin','super_admin']));

CREATE POLICY "public published templates" ON public.session_templates FOR SELECT USING (status = 'published' OR public.has_role(ARRAY['admin','super_admin']));
CREATE POLICY "admins manage templates" ON public.session_templates FOR ALL TO authenticated USING (public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['admin','super_admin']));

CREATE POLICY "public published instances" ON public.session_instances FOR SELECT USING (status IN ('published','completed') OR public.has_role(ARRAY['facilitator','admin','super_admin']));
CREATE POLICY "admins manage instances" ON public.session_instances FOR ALL TO authenticated USING (public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['admin','super_admin']));

CREATE POLICY "users read own bookings" ON public.bookings FOR SELECT TO authenticated USING (user_id = public.current_profile_id() OR public.has_role(ARRAY['facilitator','admin','super_admin']));
CREATE POLICY "users create own bookings" ON public.bookings FOR INSERT TO authenticated WITH CHECK (user_id = public.current_profile_id());
CREATE POLICY "admins update bookings" ON public.bookings FOR UPDATE TO authenticated USING (public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['admin','super_admin']));

CREATE POLICY "users read own payments" ON public.payments FOR SELECT TO authenticated USING (user_id = public.current_profile_id() OR public.has_role(ARRAY['admin','super_admin']));
CREATE POLICY "admins manage payments" ON public.payments FOR ALL TO authenticated USING (public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['admin','super_admin']));

CREATE POLICY "attendance visible to owners and staff" ON public.attendance_records FOR SELECT TO authenticated USING (user_id = public.current_profile_id() OR public.has_role(ARRAY['facilitator','admin','super_admin']));
CREATE POLICY "staff manage attendance" ON public.attendance_records FOR ALL TO authenticated USING (public.has_role(ARRAY['facilitator','admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['facilitator','admin','super_admin']));

CREATE POLICY "admins manage certificate templates" ON public.certificate_templates FOR ALL TO authenticated USING (public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['admin','super_admin']));

CREATE POLICY "users read own certificates" ON public.certificates FOR SELECT TO authenticated USING (user_id = public.current_profile_id() OR public.has_role(ARRAY['admin','super_admin']));
CREATE POLICY "admins manage certificates" ON public.certificates FOR ALL TO authenticated USING (public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['admin','super_admin']));

CREATE POLICY "public reviews" ON public.reviews FOR SELECT USING (is_public OR user_id = public.current_profile_id() OR public.has_role(ARRAY['admin','super_admin']));
CREATE POLICY "users create reviews" ON public.reviews FOR INSERT TO authenticated WITH CHECK (user_id = public.current_profile_id());
CREATE POLICY "admins manage reviews" ON public.reviews FOR ALL TO authenticated USING (public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['admin','super_admin']));

CREATE POLICY "users read own notifications" ON public.notifications FOR SELECT TO authenticated USING (user_id = public.current_profile_id() OR public.has_role(ARRAY['admin','super_admin']));
CREATE POLICY "users update own notifications" ON public.notifications FOR UPDATE TO authenticated USING (user_id = public.current_profile_id()) WITH CHECK (user_id = public.current_profile_id());
CREATE POLICY "admins manage notifications" ON public.notifications FOR ALL TO authenticated USING (public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['admin','super_admin']));

CREATE POLICY "staff read audit logs" ON public.audit_logs FOR SELECT TO authenticated USING (public.has_role(ARRAY['admin','super_admin']));
CREATE POLICY "staff insert audit logs" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (public.has_role(ARRAY['facilitator','admin','super_admin']));

CREATE POLICY "materials visible to attendees and staff" ON public.session_materials FOR SELECT TO authenticated USING (
  public.has_role(ARRAY['facilitator','admin','super_admin'])
  OR EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.session_instance_id = session_materials.session_instance_id
      AND b.user_id = public.current_profile_id()
      AND b.status IN ('confirmed','attended','completed')
  )
);
CREATE POLICY "staff manage materials" ON public.session_materials FOR ALL TO authenticated USING (public.has_role(ARRAY['facilitator','admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['facilitator','admin','super_admin']));

CREATE POLICY "admins manage stripe webhook events" ON public.stripe_webhook_events FOR ALL TO authenticated USING (public.has_role(ARRAY['admin','super_admin'])) WITH CHECK (public.has_role(ARRAY['admin','super_admin']));
