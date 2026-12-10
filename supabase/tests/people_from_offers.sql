begin;
select set_config('request.jwt.claims','{"sub":"test-owner"}',true);
do $$
declare
  offer jsonb := '{"id":"accepted-test-offer","letterType":"Job Offer","candidateName":"Accepted Person","designation":"Engineer","department":"Engineering","startDate":"2027-01-05","stipend":"600000","customSalaryEnabled":true,"customBasicMonthly":25000,"customHraMonthly":10000,"customSpecialMonthly":15000}';
  profile jsonb; personnel_id text; reference text; count_before integer;
begin
  select count(*) into count_before from public.document_studio_records where kind='employee';
  perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','letter','record_id','accepted-test-offer','data',offer,'expected_version',0,'archived',false)));
  select data into offer from public.document_studio_records where kind='letter' and record_id='accepted-test-offer';
  reference := offer->>'referenceNo';
  if reference is null or offer->>'employeeId' is not null then raise exception 'New offers need a reference without a personnel ID'; end if;
  if (select count(*) from public.document_studio_records where kind='employee')<>count_before then raise exception 'Offer issuance created a profile before acceptance'; end if;
  personnel_id := public.reserve_studio_identifier('employee');
  profile := jsonb_build_object('employeeId',personnel_id,'employeeName','Accepted Person','designation','Reviewed Engineer','basicSalary',26000,'hra',10000,'allowances',14000,'sourceOfferId','accepted-test-offer');
  perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','employee','record_id',personnel_id,'data',profile,'expected_version',0,'archived',false)));
  if (select count(*) from public.document_studio_records where kind='employee')<>count_before+1 then raise exception 'Saving acceptance did not create a profile'; end if;
  if (select data->>'employeeName' from public.document_studio_records where kind='employee' and record_id=personnel_id)<>'Accepted Person' then raise exception 'Profile details not saved'; end if;
  begin
    perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','employee','record_id','TL-duplicate','data',profile||'{"employeeId":"TL-duplicate"}'::jsonb,'expected_version',0,'archived',false)));
    raise exception 'Duplicate offer conversion allowed';
  exception when invalid_parameter_value or unique_violation then null;
  end;
  offer := offer || '{"customBasicMonthly":30000,"customHraMonthly":12000,"customSpecialMonthly":8000}'::jsonb;
  perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','letter','record_id','accepted-test-offer','data',offer,'expected_version',1,'archived',false)));
  if (select data->>'referenceNo' from public.document_studio_records where kind='letter' and record_id='accepted-test-offer')<>reference then raise exception 'Reference changed on offer revision'; end if;
  if (select data->>'basicSalary' from public.document_studio_records where kind='employee' and record_id=personnel_id)<>'26000' then raise exception 'Offer revision overwrote reviewed People salary'; end if;
  begin
    perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','employee','record_id',personnel_id,'data',profile-'sourceOfferId','expected_version',1,'archived',false)));
    raise exception 'Source offer provenance was lost';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','employee','record_id','TL-invalid','data','{"employeeId":"TL-invalid","sourceOfferId":"missing-offer"}'::jsonb,'expected_version',0,'archived',false)));
    raise exception 'Missing source offer allowed';
  exception when invalid_parameter_value then null;
  end;
  perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','letter','record_id','accepted-intern','data','{"id":"accepted-intern","letterType":"Internship Offer","candidateName":"Unpaid Intern","noStipend":true,"stipend":"No-Stipend"}'::jsonb,'expected_version',0,'archived',false)));
  if (select count(*) from public.document_studio_records where kind='employee')<>count_before+1 then raise exception 'Internship issuance created a People profile'; end if;
  if (select data->>'employeeId' from public.document_studio_records where kind='letter' and record_id='accepted-intern') is not null then raise exception 'Intern ID assigned before acceptance'; end if;
  perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','employee','record_id',personnel_id,'data',profile,'expected_version',1,'archived',true)));
  begin
    perform public.save_document_studio_records(jsonb_build_array(jsonb_build_object('kind','employee','record_id','TL-reissue','data',profile||'{"employeeId":"TL-reissue"}'::jsonb,'expected_version',0,'archived',false)));
    raise exception 'Archived conversion was reused';
  exception when invalid_parameter_value or unique_violation then null;
  end;
end $$;
rollback;
