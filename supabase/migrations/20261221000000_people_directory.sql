-- Add a relational directory while preserving the existing document registry.
-- During this compatibility phase the People UI writes through the registry.
create table public.people (
  id uuid primary key default gen_random_uuid(),
  person_code text not null unique,
  full_name text not null,
  person_type text not null check (person_type in ('employee','intern')),
  email text,
  phone text,
  department text,
  designation text,
  joining_date text,
  ending_date text,
  archived boolean not null default false,
  student_id uuid unique references public.students(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.people enable row level security;
create policy people_admin_read on public.people for select to anon,authenticated
  using (public.has_admin_access());
grant select on public.people to anon,authenticated;
-- Writes go through the existing authorized, version-checked registry RPC.
create function public.sync_studio_person() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind <> 'employee' then return new; end if;
  insert into public.people(person_code,full_name,person_type,email,phone,department,designation,joining_date,ending_date,archived)
  values(new.record_id,coalesce(new.data->>'employeeName',''),
    case when new.data->>'personnelType'='intern' then 'intern' else 'employee' end,
    nullif(lower(btrim(new.data->>'email')),''),nullif(btrim(new.data->>'phone'),''),
    new.data->>'department',new.data->>'designation',new.data->>'dateOfJoining',new.data->>'endDate',new.archived)
  on conflict(person_code) do update set full_name=excluded.full_name,person_type=excluded.person_type,
    email=excluded.email,phone=excluded.phone,department=excluded.department,designation=excluded.designation,
    joining_date=excluded.joining_date,ending_date=excluded.ending_date,archived=excluded.archived,updated_at=now();
  return new;
end;
$$;
revoke all on function public.sync_studio_person() from public,anon,authenticated;
create trigger sync_studio_person after insert or update on public.document_studio_records
  for each row execute function public.sync_studio_person();
insert into public.people(person_code,full_name,person_type,email,phone,department,designation,joining_date,ending_date,archived)
select record_id,coalesce(data->>'employeeName',''),
  case when data->>'personnelType'='intern' then 'intern' else 'employee' end,
  nullif(lower(btrim(data->>'email')),''),nullif(btrim(data->>'phone'),''),
  data->>'department',data->>'designation',data->>'dateOfJoining',data->>'endDate',archived
from public.document_studio_records where kind='employee';

-- Preserve the existing employee/document allocator and all historical IDs.
alter function public.reserve_studio_identifier(text) rename to reserve_studio_legacy_identifier;
create function public.reserve_studio_identifier(p_kind text) returns text
language plpgsql security invoker set search_path=public as $$
declare observed bigint; allocated bigint;
begin
  if not public.has_admin_access() then raise exception 'Active staff access is required.' using errcode='42501'; end if;
  if p_kind is distinct from 'intern' then return public.reserve_studio_legacy_identifier(p_kind); end if;
  select greatest(100,coalesce(max(substring(record_id from '^TL-INT-([0-9]+)$')::bigint),100))
    into observed from public.document_studio_records where kind='employee';
  insert into public.studio_identifier_counters as counters(scope,last_value) values('intern',observed+1)
    on conflict(scope) do update set last_value=greatest(counters.last_value,observed)+1
    returning last_value into allocated;
  return 'TL-INT-' || allocated::text;
end;
$$;
revoke all on function public.reserve_studio_identifier(text) from public;
grant execute on function public.reserve_studio_identifier(text) to anon,authenticated;
