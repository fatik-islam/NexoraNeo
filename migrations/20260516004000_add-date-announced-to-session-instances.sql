alter table public.session_instances
add column if not exists date_announced boolean not null default true;

update public.session_instances as si
set date_announced = not coalesce(st.coming_soon, false)
from public.session_templates as st
where st.id = si.session_template_id;

update public.session_templates
set coming_soon = false
where coming_soon = true;
