begin;

alter table public.mock_interview_bookings
  add column if not exists guest_emails text[];

insert into public.company_settings (id, settings)
values (true, '{}'::jsonb)
on conflict (id) do nothing;

create or replace function public.lms_admin_schedule_mock(
  p_student uuid,
  p_starts_at timestamptz,
  p_duration_minutes integer,
  p_first_hour integer,
  p_last_hour integer,
  p_prepared_topics text default ''
) returns uuid
language plpgsql security definer set search_path=public as $$
declare
  student_row public.students;
  slot_row public.mock_interview_slots;
  booking_id uuid;
  local_time timestamp := p_starts_at at time zone 'Asia/Colombo';
  finishes_at timestamptz := p_starts_at + make_interval(mins => p_duration_minutes);
begin
  if auth.role() <> 'service_role' then
    raise exception 'Server access required.' using errcode='42501';
  end if;
  if p_duration_minutes not between 5 and 180
    or p_starts_at <= now() or p_starts_at > now() + interval '60 days'
    or extract(second from local_time) <> 0
    or extract(hour from local_time) * 60 + extract(minute from local_time) + p_duration_minutes > p_last_hour * 60
    or extract(hour from local_time) < p_first_hour
    or p_first_hour < 0 or p_last_hour > 24 or p_first_hour >= p_last_hour then
    raise exception 'This interview time is unavailable.';
  end if;
  select * into student_row from public.students where id=p_student and status='active' for update;
  if not found then raise exception 'Choose an active student.'; end if;

  perform pg_advisory_xact_lock(61014003);
  select * into slot_row from public.mock_interview_slots
    where status in ('open','full') and starts_at<finishes_at and ends_at>p_starts_at
    order by starts_at limit 1 for update;
  if found then
    if slot_row.status<>'open' or slot_row.batch_id is not null
      or slot_row.starts_at<>p_starts_at or slot_row.ends_at<>finishes_at
      or exists(select 1 from public.mock_interview_bookings
        where slot_id=slot_row.id and status in ('requested','approving','booked','completed','no_show')) then
      raise exception 'This interview time was just taken.';
    end if;
  else
    insert into public.mock_interview_slots(batch_id,mentor_name,starts_at,ends_at,capacity,status)
      values(null,'LihaTech interviewer',p_starts_at,finishes_at,1,'open') returning * into slot_row;
  end if;
  if exists(select 1 from public.mock_interview_bookings booking
    join public.mock_interview_slots slot on slot.id=booking.slot_id
    where booking.student_id=p_student and booking.status in ('requested','approving','booked')
      and slot.status<>'cancelled' and slot.starts_at<finishes_at and slot.ends_at>p_starts_at) then
    raise exception 'The student already has an interview at this time.';
  end if;
  insert into public.mock_interview_bookings(slot_id,student_id,status,prepared_topics)
    values(slot_row.id,p_student,'requested',coalesce(btrim(p_prepared_topics),''))
    returning id into booking_id;
  return booking_id;
end $$;

revoke all on function public.lms_admin_schedule_mock(uuid,timestamptz,integer,integer,integer,text)
  from public,anon,authenticated;
grant execute on function public.lms_admin_schedule_mock(uuid,timestamptz,integer,integer,integer,text)
  to service_role;

notify pgrst, 'reload schema';
commit;
