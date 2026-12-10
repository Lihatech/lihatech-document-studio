-- IDs are allocated in the database so concurrent staff sessions cannot reuse them.
create table public.studio_identifier_counters (
  scope text primary key,
  last_value bigint not null check (last_value >= 0)
);
alter table public.studio_identifier_counters enable row level security;
create policy studio_counter_staff on public.studio_identifier_counters for all to anon, authenticated
  using (public.has_admin_access()) with check (public.has_admin_access());
grant select, insert, update on public.studio_identifier_counters to anon, authenticated;

create function public.reserve_studio_identifier(p_kind text)
returns text language plpgsql security invoker set search_path = public as $$
declare
  scope_name text; prefix text; observed bigint; allocated bigint;
begin
  if not public.has_admin_access() then raise exception 'Active staff access is required.' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('employee', 'letter', 'payslip') then
    raise exception 'Invalid identifier kind.' using errcode = '22023';
  end if;
  if p_kind = 'employee' then
    scope_name := 'employee'; prefix := 'TL-';
    select greatest(100, coalesce(max(substring(record_id from '^TL-([0-9]+)$')::bigint), 100))
      into observed from public.document_studio_records where kind = 'employee';
  else
    scope_name := p_kind || ':' || extract(year from current_date)::text;
    prefix := 'TL-' || case p_kind when 'letter' then 'LET' else 'PAY' end || '-' || extract(year from current_date)::text || '-';
    select coalesce(max(substring(data->>'referenceNo' from length(prefix) + 1)::bigint), 0)
      into observed from public.document_studio_records
      where kind = p_kind and data->>'referenceNo' ~ ('^' || prefix || '[0-9]+$');
  end if;
  insert into public.studio_identifier_counters as counters (scope, last_value)
    values (scope_name, observed + 1)
    on conflict (scope) do update set last_value = greatest(counters.last_value, observed) + 1
    returning last_value into allocated;
  return prefix || case when p_kind = 'employee' then allocated::text else lpad(allocated::text, greatest(4, length(allocated::text)), '0') end;
end;
$$;
revoke all on function public.reserve_studio_identifier(text) from public;
grant execute on function public.reserve_studio_identifier(text) to anon, authenticated;

create function public.assign_studio_document_identity()
returns trigger language plpgsql security invoker set search_path = public as $$
declare
  personnel_id text; person public.document_studio_records; profile jsonb; new_profile jsonb;
  is_intern boolean; monthly_stipend numeric; is_offer boolean;
  component text; amount numeric; component_total numeric := 0; annual_amount numeric;
begin
  if new.kind not in ('letter', 'payslip') then return new; end if;
  if not public.has_admin_access() then raise exception 'Active staff access is required.' using errcode = '42501'; end if;

  if not new.archived and new.kind = 'letter' and new.data->>'letterType' = 'Job Offer'
      and coalesce((new.data->>'customSalaryEnabled')::boolean, false) then
    annual_amount := coalesce(nullif(regexp_replace(coalesce(new.data->>'stipend', ''), '[^0-9]', '', 'g'), '')::numeric, 0);
    foreach component in array array['customBasicMonthly', 'customHraMonthly', 'customSpecialMonthly', 'customOtherMonthly', 'customEmployerPFMonthly', 'customEmployerESICMonthly', 'customOtherBenefitsMonthly'] loop
      amount := coalesce((new.data->>component)::numeric, 0);
      if amount < 0 then raise exception 'Salary components cannot be negative.' using errcode = '22023'; end if;
      component_total := component_total + amount;
    end loop;
    if annual_amount <= 0 or abs(component_total - round(annual_amount / 12)) >= 0.01 then
      raise exception 'Salary components must total the monthly CTC.' using errcode = '22023';
    end if;
  end if;

  -- Reference numbers belong to documents and stay stable when edited or archived.
  if tg_op = 'UPDATE' and coalesce(old.data->>'referenceNo', '') <> '' then
    new.data := new.data || jsonb_build_object('referenceNo', old.data->>'referenceNo');
  elsif tg_op = 'UPDATE' and new.kind = 'letter' then
    -- Older letters printed a derived reference; retain it when edited or archived.
    new.data := new.data || jsonb_build_object('referenceNo', 'LT/HR/' ||
      left(coalesce(nullif(old.data->>'startDate',''), nullif(old.data->>'issueDate',''), old.updated_at::text),4) || '/' || upper(right(old.record_id,4)));
  elsif coalesce(btrim(new.data->>'referenceNo'), '') = '' then
    new.data := new.data || jsonb_build_object('referenceNo', public.reserve_studio_identifier(new.kind));
  end if;

  if new.archived then return new; end if;
  personnel_id := nullif(btrim(new.data->>'employeeId'), '');
  -- A registered student keeps the same personnel ID across subsequent letters.
  if personnel_id is null and nullif(new.data->>'studentId', '') is not null then
    select record_id into personnel_id from public.document_studio_records
      where kind = 'employee' and not archived and data->>'studentId' = new.data->>'studentId'
      order by record_id limit 1;
  end if;
  if personnel_id is null then personnel_id := public.reserve_studio_identifier('employee'); end if;
  new.data := new.data || jsonb_build_object('employeeId', personnel_id);

  select * into person from public.document_studio_records
    where kind = 'employee' and record_id = personnel_id for update;
  if found and person.archived then raise exception 'This personnel profile is archived. Choose an active profile.'; end if;
  profile := coalesce(person.data, '{}'::jsonb);
  is_intern := new.data->>'letterType' = 'Internship Offer' or new.data->>'personnelType' = 'intern';
  is_offer := new.kind = 'letter' and new.data->>'letterType' in ('Job Offer', 'Internship Offer');
  monthly_stipend := coalesce(nullif(regexp_replace(coalesce(new.data->>'stipend', ''), '[^0-9]', '', 'g'), '')::numeric, 0);

  if person.record_id is null then
    new_profile := jsonb_build_object(
      'employeeId', personnel_id, 'employeeName', coalesce(new.data->>'candidateName', new.data->>'employeeName', ''),
      'personnelType', case when is_intern then 'intern' else 'employee' end,
      'designation', coalesce(new.data->>'designation', ''), 'department', coalesce(new.data->>'department', ''),
      'pan', coalesce(new.data->>'pan', ''), 'dateOfJoining', coalesce(new.data->>'dateOfJoining', new.data->>'startDate', ''),
      'bankAccName', coalesce(new.data->>'bankAccName', ''), 'location', coalesce(new.data->>'location', ''),
      'pfAccountNumber', coalesce(new.data->>'pfAccountNumber', ''), 'uan', coalesce(new.data->>'uan', new.data->>'uanEsic', ''),
      'daysInMonth', 30, 'effectiveWorkDays', 30, 'lop', 0,
      'basicSalary', coalesce((new.data->>'basicSalary')::numeric, (new.data->>'customBasicMonthly')::numeric, case when is_intern then monthly_stipend else 0 end),
      'hra', coalesce((new.data->>'hra')::numeric, (new.data->>'customHraMonthly')::numeric, 0),
      'allowances', coalesce((new.data->>'allowances')::numeric, coalesce((new.data->>'customSpecialMonthly')::numeric, 0) + coalesce((new.data->>'customOtherMonthly')::numeric, 0)),
      'pf', coalesce((new.data->>'pf')::numeric, 0), 'professionalTax', coalesce((new.data->>'professionalTax')::numeric, 0)
    );
    if new.kind = 'letter' then
      new_profile := new_profile || jsonb_strip_nulls(jsonb_build_object(
        'studentId', new.data->>'studentId', 'endDate', new.data->>'endDate', 'address', new.data->>'collegeName',
        'stipend', new.data->>'stipend', 'duration', new.data->>'duration', 'mode', new.data->>'mode',
        'employmentType', new.data->>'employmentType', 'dob', new.data->>'dob', 'parentName', new.data->>'parentName',
        'skillCategory', new.data->>'skillCategory', 'reportingInstructions', new.data->>'reportingInstructions', 'noStipend', new.data->'noStipend', 'addressTo', new.data->>'addressTo',
        'aadhaar', new.data->>'aadhaar', 'reportingTo', new.data->>'reportingTo', 'probation', new.data->>'probation',
        'workingDays', new.data->>'workingDays', 'workingHours', new.data->>'workingHours', 'noticePeriod', new.data->>'noticePeriod',
        'annualCTC', case when new.data->>'letterType' = 'Job Offer' then monthly_stipend else null end,
        'specialAllowance', new.data->'customSpecialMonthly', 'otherAllowance', new.data->'customOtherMonthly',
        'salaryAutoBasic', new.data->'salaryAutoBasic', 'salaryAutoHra', new.data->'salaryAutoHra', 'salaryAutoSpecial', new.data->'salaryAutoSpecial',
        'employerPF', new.data->'customEmployerPFMonthly', 'employerESIC', new.data->'customEmployerESICMonthly',
        'otherBenefits', new.data->'customOtherBenefitsMonthly'));
    end if;
    insert into public.document_studio_records (kind, record_id, data) values ('employee', personnel_id, new_profile);
  elsif is_offer then
    -- Offer revisions update master role/pay data; historical documents remain snapshots.
    new_profile := profile || jsonb_strip_nulls(jsonb_build_object(
      'employeeName', new.data->>'candidateName', 'designation', new.data->>'designation', 'department', new.data->>'department',
      'personnelType', case when is_intern then 'intern' else 'employee' end,
      'dateOfJoining', new.data->>'startDate', 'endDate', new.data->>'endDate', 'location', new.data->>'location',
      'address', new.data->>'collegeName', 'studentId', new.data->>'studentId', 'stipend', new.data->>'stipend',
      'duration', new.data->>'duration', 'mode', new.data->>'mode', 'employmentType', new.data->>'employmentType',
      'skillCategory', new.data->>'skillCategory', 'reportingInstructions', new.data->>'reportingInstructions', 'noStipend', new.data->'noStipend', 'addressTo', new.data->>'addressTo',
      'dob', new.data->>'dob', 'parentName', new.data->>'parentName', 'aadhaar', new.data->>'aadhaar',
      'reportingTo', new.data->>'reportingTo', 'probation', new.data->>'probation', 'workingDays', new.data->>'workingDays',
      'workingHours', new.data->>'workingHours', 'noticePeriod', new.data->>'noticePeriod',
      'annualCTC', case when not is_intern then monthly_stipend else null end,
      'specialAllowance', new.data->'customSpecialMonthly', 'otherAllowance', new.data->'customOtherMonthly',
      'salaryAutoBasic', new.data->'salaryAutoBasic', 'salaryAutoHra', new.data->'salaryAutoHra', 'salaryAutoSpecial', new.data->'salaryAutoSpecial',
      'basicSalary', case when is_intern then to_jsonb(monthly_stipend) else new.data->'customBasicMonthly' end,
      'hra', case when is_intern then '0'::jsonb else new.data->'customHraMonthly' end,
      'allowances', case when is_intern then 0 else coalesce((new.data->>'customSpecialMonthly')::numeric, 0) + coalesce((new.data->>'customOtherMonthly')::numeric, 0) end,
      'employerPF', new.data->'customEmployerPFMonthly', 'employerESIC', new.data->'customEmployerESICMonthly', 'otherBenefits', new.data->'customOtherBenefitsMonthly'));
    update public.document_studio_records set data = new_profile, version = version + 1, updated_at = now()
      where kind = 'employee' and record_id = personnel_id;
  end if;
  return new;
end;
$$;
create trigger studio_document_identity before insert or update on public.document_studio_records
  for each row execute function public.assign_studio_document_identity();

-- Historical manually entered references may repeat. New issued references may not.
create unique index studio_generated_reference on public.document_studio_records ((data->>'referenceNo'))
  where kind in ('letter', 'payslip') and data->>'referenceNo' ~ '^TL-(LET|PAY)-[0-9]{4}-[0-9]+$';
