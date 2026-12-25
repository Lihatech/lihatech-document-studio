-- People is authoritative; WorkLog keeps numeric IDs and all work history.
alter table ems.accounts_user
  add column person_id uuid unique references public.people(id) on delete restrict,
  add column person_code text,
  add column full_name text,
  add column firebase_uid text unique,
  add column phone text,
  add column joining_date text,
  add column ending_date text;

-- Fail transactionally rather than merging ambiguous identities.
create unique index worklog_email_normalized_unique on ems.accounts_user(lower(btrim(email)));
create unique index people_ems_email_unique on public.people(lower(btrim(email)))
  where nullif(btrim(email),'') is not null;

create function public.sync_person_to_worklog() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare account_id bigint; account_person uuid; email_value text; first_value text; last_value text;
begin
  email_value := nullif(lower(btrim(new.email)),'');
  -- Incomplete profiles stay in People; no fabricated email or login is created.
  if email_value is null then
    update ems.accounts_user set is_active=false, firebase_uid=null, password='!',must_change_password=false
      where person_id=new.id;
    return new;
  end if;
  if length(email_value)>254 or email_value !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid People email before synchronizing EMS.' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(email_value,0));
  select id into account_id from ems.accounts_user where person_id=new.id for update;
  if account_id is null then
    select id,person_id into account_id,account_person from ems.accounts_user
      where lower(btrim(email))=email_value for update;
    if account_person is not null and account_person<>new.id then
      raise exception 'This email already belongs to another EMS profile.' using errcode='23505';
    end if;
    if account_id is not null and exists(select 1 from ems.accounts_user
      where id=account_id and (is_superuser or is_staff or role='ADMIN')) then
      raise exception 'An existing privileged EMS account requires manual identity review.' using errcode='23505';
    end if;
  end if;
  first_value := split_part(btrim(new.full_name),' ',1);
  last_value := btrim(substr(btrim(new.full_name),length(first_value)+1));
  if account_id is null then
    insert into ems.accounts_user(person_id,person_code,full_name,firebase_uid,phone,joining_date,ending_date,
      password,is_superuser,is_staff,is_active,date_joined,email,role,first_name,last_name,department,designation,must_change_password)
    values(new.id,new.person_code,new.full_name,new.firebase_uid,new.phone,new.joining_date,new.ending_date,
      '!',false,false,new.access_enabled and not new.archived,now(),email_value,upper(new.person_type),
      left(first_value,150),left(last_value,150),left(coalesce(new.department,''),100),left(coalesce(new.designation,''),100),false);
  else
    update ems.accounts_user set person_id=new.id,person_code=new.person_code,full_name=new.full_name,
      firebase_uid=new.firebase_uid,phone=new.phone,joining_date=new.joining_date,ending_date=new.ending_date,
      email=email_value,first_name=left(first_value,150),last_name=left(last_value,150),role=upper(new.person_type),
      department=left(coalesce(new.department,''),100),designation=left(coalesce(new.designation,''),100),
      is_active=new.access_enabled and not new.archived,is_staff=false,is_superuser=false,password='!',must_change_password=false,
      mentor_id=case when new.person_type='intern' then mentor_id else null end
      where id=account_id;
  end if;
  return new;
end;
$$;
revoke all on function public.sync_person_to_worklog() from public,anon,authenticated,worklog_runtime;
create trigger people_sync_worklog after insert or update on public.people
for each row execute function public.sync_person_to_worklog();

-- Invoke the same trigger for existing profiles without changing their identity/data.
-- This also rebuilds the directory fields if WorkLog already has matching non-admin accounts.
update public.people set full_name=full_name;

-- Central identity/activation cannot be changed by the WorkLog runtime connection.
revoke insert,update,delete,truncate,references,trigger on ems.accounts_user from worklog_runtime;
grant update(last_login,mentor_id) on ems.accounts_user to worklog_runtime;
-- SELECT is already granted, so Affan can read the synchronized details here.
