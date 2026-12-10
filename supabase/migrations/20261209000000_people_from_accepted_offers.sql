-- Preserve existing People and document references; stop onboarding at offer issuance.
create or replace function public.assign_studio_document_identity()
returns trigger language plpgsql security invoker set search_path = public as $$
declare
  personnel_id text; person public.document_studio_records; new_profile jsonb;
  is_intern boolean; monthly_stipend numeric;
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
  -- Candidates become People only when staff save an accepted offer as a profile.
  -- Existing linked offers keep their ID, but revisions do not overwrite People.
  if new.kind = 'letter' and new.data->>'letterType' in ('Job Offer', 'Internship Offer', 'Letter of Intent') then return new; end if;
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
  is_intern := new.data->>'letterType' = 'Internship Offer' or new.data->>'personnelType' = 'intern';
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
  end if;
  return new;
end;
$$;

-- One offer can create only one profile, including after that profile is archived.
create unique index studio_employee_source_offer on public.document_studio_records ((data->>'sourceOfferId'))
  where kind = 'employee' and coalesce(data->>'sourceOfferId', '') <> '';

create function public.validate_studio_offer_profile()
returns trigger language plpgsql security invoker set search_path = public as $$
declare offer public.document_studio_records;
begin
  if new.kind <> 'employee' then return new; end if;
  if tg_op = 'UPDATE' then
    if nullif(new.data->>'sourceOfferId', '') is distinct from nullif(old.data->>'sourceOfferId', '') then
      raise exception 'The source offer of a saved profile cannot be changed.' using errcode = '22023';
    end if;
    return new;
  end if;
  if coalesce(new.data->>'sourceOfferId', '') = '' then return new; end if;
  select * into offer from public.document_studio_records
    where kind = 'letter' and record_id = new.data->>'sourceOfferId' and not archived for update;
  if not found or coalesce(offer.data->>'letterType', '') not in ('Job Offer', 'Internship Offer') then
    raise exception 'Choose an active job or internship offer.' using errcode = '22023';
  end if;
  if exists(select 1 from public.document_studio_records where kind = 'employee' and
    (data->>'sourceOfferId' = offer.record_id or record_id = nullif(offer.data->>'employeeId',''))) then
    raise exception 'A People profile already exists for this offer.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger studio_offer_profile before insert or update on public.document_studio_records
  for each row execute function public.validate_studio_offer_profile();
