-- Run as database owner after migrations. Every fixture and counter change rolls back.
begin;
set local role anon;
select set_config('request.jwt.claims', '{}', true);
do $$ begin
  begin
    perform public.reserve_studio_identifier('employee');
    raise exception 'Unauthenticated ID allocation was allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
do $$ declare staff_uid text; begin
  select firebase_uid into staff_uid from public.admin_profiles where is_active and role = 'owner' and firebase_uid is not null limit 1;
  if staff_uid is null then raise exception 'Provision an owner before running the authenticated checks'; end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub',staff_uid,'email_verified',true,'iss','https://securetoken.google.com/lihatech-document-studio','aud','lihatech-document-studio')::text, true);
end $$;
set local role anon;
do $$
declare
  offer_id text := 'test-offer-' || gen_random_uuid()::text;
  experience_id text := 'test-experience-' || gen_random_uuid()::text;
  pay_id text := 'test-pay-' || gen_random_uuid()::text;
  letter jsonb; experience jsonb; person jsonb; pay jsonb; first_id text; next_id text; ref text; employee_count integer; intern_id text;
begin
  letter := jsonb_build_object('id',offer_id,'letterType','Job Offer','candidateName','Test Person','designation','Engineer',
    'department','Engineering','startDate','2027-01-05','issueDate','2026-12-08','stipend','600000',
    'customSalaryEnabled',true,'customBasicMonthly',25000,'customHraMonthly',10000,'customSpecialMonthly',15000,
    'salaryAutoBasic',true,'salaryAutoHra',true,'salaryAutoSpecial',true);
  perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','letter','record_id',offer_id,'data',letter,'expected_version',0,'archived',false)));
  select data into letter from public.document_studio_records where kind='letter' and record_id=offer_id;
  first_id := letter->>'employeeId'; ref := letter->>'referenceNo';
  if first_id !~ '^TL-[0-9]+$' or ref !~ '^TL-LET-[0-9]{4}-[0-9]+$' or first_id=ref then raise exception 'IDs and references are not distinct'; end if;
  select data into person from public.document_studio_records where kind='employee' and record_id=first_id;
  if person->>'employeeName'<>'Test Person' or (person->>'basicSalary')::numeric<>25000 or (person->>'hra')::numeric<>10000 then raise exception 'Reusable profile was not created'; end if;
  experience := jsonb_build_object('id',experience_id,'employeeId',first_id,'letterType','Experience Certificate','candidateName','Test Person');
  perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','letter','record_id',experience_id,'data',experience,'expected_version',0,'archived',false)));
  select data into experience from public.document_studio_records where kind='letter' and record_id=experience_id;
  if experience->>'employeeId'<>first_id or experience->>'referenceNo'=ref then raise exception 'Person ID must be reused, reference must be new'; end if;
  letter := letter || jsonb_build_object('referenceNo','attempt-to-change','customBasicMonthly',30000,'customHraMonthly',12000,'customSpecialMonthly',8000,'salaryAutoBasic',false);
  perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','letter','record_id',offer_id,'data',letter,'expected_version',1,'archived',false)));
  select data into letter from public.document_studio_records where kind='letter' and record_id=offer_id;
  if letter->>'referenceNo'<>ref then raise exception 'Editing changed the reference'; end if;
  select data into person from public.document_studio_records where kind='employee' and record_id=first_id;
  if (person->>'basicSalary')::numeric<>30000 or (person->>'hra')::numeric<>12000 then raise exception 'Updated offer did not update master salary'; end if;
  select data into experience from public.document_studio_records where kind='letter' and record_id=experience_id;
  if experience->>'referenceNo'=ref then raise exception 'Historical snapshot changed'; end if;
  pay := jsonb_build_object('id',pay_id,'employeeId',first_id,'employeeName','Test Person','basicSalary',30000,'hra',12000,'allowances',8000);
  perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','payslip','record_id',pay_id,'data',pay,'expected_version',0,'archived',false)));
  select data into pay from public.document_studio_records where kind='payslip' and record_id=pay_id;
  if pay->>'referenceNo' !~ '^TL-PAY-[0-9]{4}-[0-9]+$' or pay->>'employeeId'<>first_id then raise exception 'Payslip identity failed'; end if;
  select count(*) into employee_count from public.document_studio_records where kind='employee';
  begin
    perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','letter','record_id','test-duplicate-ref','data',jsonb_build_object('id','test-duplicate-ref','referenceNo',ref,'letterType','Experience Certificate','candidateName','Another Person'),'expected_version',0,'archived',false)));
    raise exception 'A duplicate generated reference was accepted';
  exception when unique_violation then null;
  end;
  if (select count(*) from public.document_studio_records where kind='employee')<>employee_count then raise exception 'Failed issuance left an orphan profile'; end if;
  intern_id := 'test-intern-' || gen_random_uuid()::text;
  perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','letter','record_id',intern_id,'data',jsonb_build_object('id',intern_id,'letterType','Internship Offer','candidateName','Test Intern','stipend','No-Stipend','noStipend',true),'expected_version',0,'archived',false)));
  select p.data into person from public.document_studio_records p join public.document_studio_records l on l.data->>'employeeId'=p.record_id
    where p.kind='employee' and l.kind='letter' and l.record_id=intern_id;
  if person->>'personnelType'<>'intern' or (person->>'basicSalary')::numeric<>0 then raise exception 'Unpaid intern profile failed'; end if;
  begin
    perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','letter','record_id',offer_id,'data',letter||'{"customBasicMonthly":-1}'::jsonb,'expected_version',2,'archived',false)));
    raise exception 'Negative salary was accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','letter','record_id',offer_id,'data',letter||'{"customBasicMonthly":1}'::jsonb,'expected_version',2,'archived',false)));
    raise exception 'Unbalanced CTC was accepted';
  exception when invalid_parameter_value then null;
  end;
  perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','letter','record_id',offer_id,'data',letter,'expected_version',2,'archived',true)));
  if (select data->>'referenceNo' from public.document_studio_records where kind='letter' and record_id=offer_id)<>ref then raise exception 'Archiving changed the reference'; end if;
  if public.reserve_studio_identifier('letter')=ref then raise exception 'An archived reference was reused'; end if;
  next_id := public.reserve_studio_identifier('employee');
  if substring(next_id from 4)::bigint <= substring(first_id from 4)::bigint then raise exception 'Personnel sequence went backwards'; end if;
  if public.reserve_studio_identifier('employee')=next_id then raise exception 'Personnel sequence reused a reservation'; end if;
  begin
    perform public.reserve_studio_identifier('invalid');
    raise exception 'Invalid identifier kind was accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;
rollback;
