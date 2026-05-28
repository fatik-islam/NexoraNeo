alter table public.session_templates
add column if not exists coming_soon boolean not null default false;
