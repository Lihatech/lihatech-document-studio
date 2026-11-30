begin;

drop function if exists public.lms_admin_schedule_mock(
  uuid,
  timestamptz,
  integer,
  integer,
  integer,
  text
);

notify pgrst, 'reload schema';
commit;
