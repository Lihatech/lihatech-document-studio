-- Archived people can be purged only by LMS administrators, without losing history.
create function public.delete_archived_person(p_record_id text, p_expected_version integer)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare
  profile public.document_studio_records%rowtype;
  person public.people%rowtype;
  account ems.accounts_user%rowtype;
  dependency record;
  referenced boolean;
begin
  if public.has_admin_access() is not true then
    raise exception 'Active staff access is required.' using errcode='42501';
  end if;
  -- Prevent a document from acquiring this personnel ID between the check and delete.
  lock table public.document_studio_records in share row exclusive mode;
  select * into profile from public.document_studio_records
    where kind='employee' and record_id=p_record_id for update;
  if not found then raise exception 'Profile no longer exists. Refresh the archive.' using errcode='40001'; end if;
  if profile.version is distinct from p_expected_version then
    raise exception 'Profile changed on another device. Refresh the archive.' using errcode='40001';
  end if;
  if not profile.archived then
    raise exception 'Archive the profile before deleting it permanently.' using errcode='22023';
  end if;
  if exists(select 1 from public.document_studio_records r
    where r.kind in ('letter','certificate','payslip') and
      (r.data->>'employeeId'=p_record_id or
       (r.kind='letter' and r.record_id=nullif(profile.data->>'sourceOfferId','')))) then
    raise exception 'This person has linked documents. Keep the profile archived to preserve their history.' using errcode='23503';
  end if;
  select * into person from public.people where person_code=p_record_id for update;
  if found then
    if not person.archived then
      raise exception 'The directory profile still has access. Refresh and archive it again.' using errcode='22023';
    end if;
    if person.student_id is not null then
      raise exception 'This person is linked to a student. Keep the profile archived.' using errcode='23503';
    end if;
    select * into account from ems.accounts_user where person_id=person.id for update;
    if found then
      if account.is_active or account.is_staff or account.is_superuser or account.role not in ('EMPLOYEE','INTERN') then
        raise exception 'An active or privileged EMS account cannot be permanently deleted here.' using errcode='22023';
      end if;
      -- Includes audit logs and future EMS tables: no cascading deletion of work history.
      for dependency in
        select c.conrelid::regclass as relation, a.attname as column_name
        from pg_catalog.pg_constraint c
        join pg_catalog.pg_attribute a on a.attrelid=c.conrelid and a.attnum=any(c.conkey)
        where c.contype='f' and c.confrelid='ems.accounts_user'::regclass
      loop
        execute format('select exists(select 1 from %s where %I=$1)',dependency.relation,dependency.column_name)
          into referenced using account.id;
        if referenced then
          raise exception 'This person has linked EMS work or audit history. Keep the profile archived.' using errcode='23503';
        end if;
      end loop;
      delete from ems.accounts_user where id=account.id;
    end if;
    delete from public.people where id=person.id;
  end if;
  delete from public.document_studio_records where kind='employee' and record_id=p_record_id;
  -- Identifier counters are deliberately retained: a new profile gets a new ID.
end;
$$;
revoke all on function public.delete_archived_person(text,integer) from public,anon,authenticated,worklog_runtime;
grant execute on function public.delete_archived_person(text,integer) to anon,authenticated;
