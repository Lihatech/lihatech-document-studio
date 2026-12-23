-- Supabase default privileges may grant broad table permissions. People writes
-- must only pass through the protected registry/RPC, including for admins.
revoke insert, update, delete, truncate, references, trigger on public.people from anon,authenticated;
grant select on public.people to anon,authenticated;
