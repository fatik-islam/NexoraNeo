insert into storage.buckets (name, public)
values ('facilitator-avatars', true)
on conflict (name) do update
set public = excluded.public,
    updated_at = now();
