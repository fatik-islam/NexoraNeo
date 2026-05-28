ALTER TABLE public.session_instances
  ADD COLUMN IF NOT EXISTS meeting_provider text NOT NULL DEFAULT 'custom' CHECK (meeting_provider IN ('zoom', 'google_meet', 'microsoft_teams', 'custom')),
  ADD COLUMN IF NOT EXISTS host_meeting_url text,
  ADD COLUMN IF NOT EXISTS access_instructions text;

CREATE INDEX IF NOT EXISTS idx_session_instances_provider_status ON public.session_instances(meeting_provider, status);

CREATE TABLE IF NOT EXISTS public.site_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_key text NOT NULL UNIQUE,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER site_content_updated_at
BEFORE UPDATE ON public.site_content
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public read site content"
ON public.site_content
FOR SELECT
USING (true);

CREATE POLICY "admins manage site content"
ON public.site_content
FOR ALL
TO authenticated
USING (public.has_role(ARRAY['admin']))
WITH CHECK (public.has_role(ARRAY['admin']));

INSERT INTO public.site_content (content_key, title, body, metadata)
VALUES
  (
    'hero',
    'Professional development that actually transforms you',
    'Inspiring PD sessions and mentoring designed to build confidence, spark growth, and elevate your career.',
    jsonb_build_object(
      'eyebrow', 'Melbourne, Australia — Est. 2025',
      'locationLabel', 'Melbourne, Australia — Est. 2025',
      'primaryCtaLabel', 'Browse sessions',
      'primaryCtaHref', '/sessions',
      'secondaryCtaLabel', 'Book free consult',
      'secondaryCtaHref', '/contact?subject=Free%20consultation%20enquiry',
      'heroImageUrl', 'https://images.unsplash.com/photo-1517048676732-d65bc937f952?q=80&w=1800&auto=format&fit=crop',
      'tags', jsonb_build_array('Leadership', 'Confidence building', 'Entrepreneurship', 'VET professionals', 'Security industry', 'Personal growth'),
      'programFocus', jsonb_build_array(
        jsonb_build_object('title', 'Leadership and communication', 'body', 'Live sessions, mentoring, and practical growth tools.'),
        jsonb_build_object('title', 'Confidence and mindset', 'body', 'Build professional confidence with tools you can apply immediately.'),
        jsonb_build_object('title', 'Entrepreneurship and innovation', 'body', 'Structured sessions for growth-minded professionals and teams.')
      )
    )
  ),
  (
    'about',
    'Premium professional development for Melbourne and Australia-wide teams',
    'NexoraNeo designs practical PD sessions, mentoring and membership programs for professionals who need usable tools, recognised completion records and a clear pathway from learning to implementation.',
    jsonb_build_object(
      'eyebrow', 'About NexoraNeo'
    )
  ),
  (
    'faq',
    'Common questions',
    'Answers about bookings, certificates, verification, and PD delivery.',
    jsonb_build_object(
      'eyebrow', 'FAQ',
      'items', jsonb_build_array(
        jsonb_build_object('question', 'When is a booking confirmed?', 'answer', 'Only after Stripe confirms payment through the webhook. Success redirects never mark a booking paid.'),
        jsonb_build_object('question', 'How are certificates issued?', 'answer', 'Certificates require a confirmed booking, attended status, completed session instance and a certificate-eligible session template.'),
        jsonb_build_object('question', 'Can I verify a certificate publicly?', 'answer', 'Yes. The verification page exposes only safe certificate metadata and no private account data.'),
        jsonb_build_object('question', 'How do online sessions run?', 'answer', 'Online and hybrid sessions can use Zoom, Google Meet, Microsoft Teams, or a custom meeting room link managed from the session schedule.')
      )
    )
  ),
  (
    'contact',
    'Talk to NexoraNeo',
    'Send your question, membership enquiry, or free consult request here and it will go directly to our team.',
    jsonb_build_object(
      'eyebrow', 'Contact us',
      'emailCardTitle', 'Email',
      'emailCardBody', 'Free consult requests, program enquiries, and partnership questions are all handled from this inbox.',
      'emailAddress', 'info@nexoraneo.com'
    )
  )
ON CONFLICT (content_key) DO NOTHING;
