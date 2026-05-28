ALTER TABLE public.session_templates
  ALTER COLUMN max_attendees_default DROP NOT NULL;

ALTER TABLE public.session_templates
  DROP CONSTRAINT IF EXISTS session_templates_max_attendees_default_check;

ALTER TABLE public.session_instances
  ALTER COLUMN capacity DROP NOT NULL;

ALTER TABLE public.session_instances
  DROP CONSTRAINT IF EXISTS session_instances_capacity_check;

UPDATE public.session_templates
SET max_attendees_default = NULL;

UPDATE public.session_instances
SET capacity = NULL;
