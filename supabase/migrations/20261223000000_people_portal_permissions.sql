-- EMS uses Firebase identity independently of the existing LMS admin/student session.
alter table public.people add column firebase_uid text unique;
alter table public.people add column access_enabled boolean not null default false;

create function public.ems_reset_identity() returns trigger
language plpgsql set search_path=public as $$
begin
  if new.email is distinct from old.email or not new.access_enabled or new.archived then
    new.firebase_uid := null;
  end if;
  return new;
end;
$$;
revoke all on function public.ems_reset_identity() from public,anon,authenticated;
create trigger ems_reset_identity before update on public.people
for each row execute function public.ems_reset_identity();

create or replace function public.sync_studio_person() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if new.kind <> 'employee' then return new; end if;
  insert into public.people(person_code,full_name,person_type,email,phone,department,designation,joining_date,ending_date,archived,access_enabled)
  values(new.record_id,coalesce(new.data->>'employeeName',''),
    case when new.data->>'personnelType'='intern' then 'intern' else 'employee' end,
    nullif(lower(btrim(new.data->>'email')),''),nullif(btrim(new.data->>'phone'),''),
    new.data->>'department',new.data->>'designation',new.data->>'dateOfJoining',new.data->>'endDate',new.archived,
    coalesce(new.data->>'emsAccessEnabled','false')='true')
  on conflict(person_code) do update set full_name=excluded.full_name,person_type=excluded.person_type,
    email=excluded.email,phone=excluded.phone,department=excluded.department,designation=excluded.designation,
    joining_date=excluded.joining_date,ending_date=excluded.ending_date,archived=excluded.archived,
    access_enabled=excluded.access_enabled,updated_at=now();
  return new;
end;
$$;

-- Safe helper for future EMS ownership policies; never accepts a caller-supplied UID.
create function public.ems_person_id() returns uuid
language sql stable security definer set search_path=public as $$
  select id from public.people where public.lms_verified_user()
    and firebase_uid=auth.jwt()->>'sub' and access_enabled and not archived;
$$;
revoke all on function public.ems_person_id() from public;
grant execute on function public.ems_person_id() to anon,authenticated;
create policy people_self_read on public.people for select to anon,authenticated
using(id=public.ems_person_id());

create function public.ems_session() returns jsonb
language plpgsql security definer set search_path=public as $$
declare p public.people; em text; matches integer;
begin
  if not public.lms_verified_user() then
    raise exception 'Sign in with a verified Google account.' using errcode='42501';
  end if;
  if public.has_admin_access() then
    return jsonb_build_object('role','admin');
  end if;
  em := lower(btrim(auth.jwt()->>'email'));
  if coalesce(em,'')='' then raise exception 'A verified email is required.' using errcode='42501'; end if;
  -- Serialize competing first-login bindings and fail closed on duplicate emails.
  perform pg_advisory_xact_lock(hashtextextended(em,0));
  select count(*) into matches from public.people where email=em and access_enabled and not archived;
  if matches<>1 then raise exception 'Contact admin to enable your unique People profile.' using errcode='42501'; end if;
  select * into p from public.people where email=em and access_enabled and not archived for update;
  if p.firebase_uid is not null and p.firebase_uid<>auth.jwt()->>'sub' then
    raise exception 'Profile is linked to another account. Contact admin.' using errcode='42501';
  end if;
  update public.people set firebase_uid=auth.jwt()->>'sub' where id=p.id;
  return jsonb_build_object('role',p.person_type,'person_id',p.id,'person_code',p.person_code,'full_name',p.full_name);
end;
$$;
revoke all on function public.ems_session() from public;
grant execute on function public.ems_session() to anon,authenticated;
-- No employee/intern INSERT, UPDATE or DELETE grants. Registry remains admin-only.
