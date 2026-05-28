DROP TABLE IF EXISTS public.membership_subscriptions CASCADE;

ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS membership_plan_id,
  DROP COLUMN IF EXISTS membership_status;

DROP TABLE IF EXISTS public.membership_plans CASCADE;

UPDATE public.site_content
SET
  body = 'NexoraNeo designs practical PD sessions and mentoring programs for professionals who need usable tools, recognised completion records and a clear pathway from learning to implementation.',
  updated_at = now()
WHERE content_key = 'about';

UPDATE public.site_content
SET
  body = 'Send your question or free consult request here and it will go directly to our team.',
  updated_at = now()
WHERE content_key = 'contact';
