-- A student's last name is optional (an empty one is stored as ''; the columns stay not null so that no reader meets a null).
-- A teacher or a parent still needs one: the screens ask for it, and save_my_profile and rename_person check it for anyone
-- who is not a student. The notifications of the log are cleared out after 30 days instead of a year.

alter table public.profiles drop constraint profiles_names;
alter table public.profiles add constraint profiles_names
  check (btrim(first_name) <> '' and char_length(first_name) <= 100 and char_length(last_name) <= 100);

alter table public.enrolment_requests drop constraint enrolment_requests_student_last_name_check;
alter table public.enrolment_requests add constraint enrolment_requests_student_last_name_check
  check (char_length(student_last_name) <= 100);

-- Same as before, except that only the first name is required.
create or replace function private.upsert_profile(p_email text, p_first_name text, p_last_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_id uuid;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 254 then
    raise exception 'invalid email' using errcode = 'PT400';
  end if;
  if btrim(coalesce(p_first_name, '')) = '' then
    raise exception 'the first name is required' using errcode = 'PT400';
  end if;

  insert into public.profiles (email, first_name, last_name)
  values (v_email, btrim(p_first_name), btrim(coalesce(p_last_name, '')))
  on conflict (email) do nothing
  returning id into v_id;

  if v_id is not null then
    insert into public.notifications (recipient_id, kind, payload)
    values (v_id, 'welcome', jsonb_build_object('first_name', btrim(p_first_name)));
    return v_id;
  end if;

  select id into v_id from public.profiles where email = v_email;
  return v_id;
end $$;

-- Same as before, except that a student may have no last name.
create or replace function public.rename_person(p_profile_id uuid, p_first_name text, p_last_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.current_teacher_id();
  v_first text := btrim(coalesce(p_first_name, ''));
  v_last text := btrim(coalesce(p_last_name, ''));
begin
  -- no separate "is a teacher" check: for anyone else v_me is null, which never equals a teacher_id below
  if not (
    exists (select 1 from public.students s where s.profile_id = p_profile_id and s.teacher_id = v_me)
    or exists (
      select 1 from public.parent_students ps join public.students s on s.id = ps.student_id
       where ps.parent_id = p_profile_id and s.teacher_id = v_me
    )
  ) or exists (select 1 from public.teachers where profile_id = p_profile_id)
     or exists (select 1 from public.profiles where id = p_profile_id and is_admin) then
    raise exception 'not allowed' using errcode = 'PT403';
  end if;

  if v_first = '' or (v_last = '' and not exists (select 1 from public.students s where s.profile_id = p_profile_id)) or char_length(v_first) > 100 or char_length(v_last) > 100 then
    raise exception 'first and last name are required (at most 100 characters)' using errcode = 'PT400';
  end if;

  update public.profiles set first_name = v_first, last_name = v_last where id = p_profile_id;
end $$;

-- Same as before, except that a student may have no last name.
create or replace function public.save_my_profile(p_phone text, p_people jsonb, p_consent boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.current_profile_id();
  v_confirmed timestamptz;
  v_erased timestamptz;
  v_is_parent boolean;
  v_own text;
  v_person jsonb;
  v_pid uuid;
  v_self boolean;
  v_first text;
  v_last text;
  v_school text;
  v_grade text;
  v_city text;
  v_teacher text;
  v_situation text;
  v_phone text;
  v_seen uuid[] := '{}';
  v_request uuid;
begin
  if v_me is null then
    raise exception 'not allowed' using errcode = 'PT403';
  end if;
  select profile_confirmed_at, erased_at into v_confirmed, v_erased from public.profiles where id = v_me for update;
  if v_erased is not null then
    raise exception 'this person was erased' using errcode = 'PT409';
  end if;
  v_is_parent := exists (select 1 from public.parents where profile_id = v_me);
  if not v_is_parent and not exists (select 1 from public.students where profile_id = v_me) then
    raise exception 'not allowed' using errcode = 'PT403';
  end if;
  if p_people is null or jsonb_typeof(p_people) <> 'array' then
    raise exception 'the people have to be a list' using errcode = 'PT400';
  end if;

  if btrim(coalesce(p_phone, '')) = '' then
    if v_is_parent then
      raise exception 'a parent needs a phone number' using errcode = 'PT400';
    end if;
    v_own := null;
  else
    v_own := private.normalize_phone(p_phone);
    if v_own is null then
      raise exception 'invalid phone number' using errcode = 'PT400';
    end if;
  end if;
  if v_confirmed is null and not coalesce(p_consent, false) then
    raise exception 'the privacy policy has to be accepted' using errcode = 'PT400';
  end if;

  -- every one of them, once
  for v_person in select * from jsonb_array_elements(p_people) loop
    begin
      v_pid := (v_person ->> 'profile_id')::uuid;
    exception when others then
      raise exception 'invalid person' using errcode = 'PT400';
    end;
    if v_pid is null or v_pid = any (v_seen) then
      raise exception 'invalid person' using errcode = 'PT400';
    end if;
    select m.is_self into v_self from private.member_people(v_me) m where m.pid = v_pid;
    if not found then
      raise exception 'not allowed' using errcode = 'PT403';
    end if;
    v_seen := v_seen || v_pid;

    v_first := btrim(coalesce(v_person ->> 'first_name', ''));
    v_last := btrim(coalesce(v_person ->> 'last_name', ''));
    v_school := btrim(coalesce(v_person ->> 'school', ''));
    v_grade := btrim(coalesce(v_person ->> 'grade', ''));
    v_city := nullif(btrim(coalesce(v_person ->> 'city_part', '')), '');
    v_teacher := nullif(btrim(coalesce(v_person ->> 'school_teacher', '')), '');
    v_situation := nullif(btrim(coalesce(v_person ->> 'situation', '')), '');
    if v_first = '' or (v_last = '' and not exists (select 1 from public.students s where s.profile_id = v_pid)) or char_length(v_first) > 100 or char_length(v_last) > 100 then
      raise exception 'first and last name are required' using errcode = 'PT400';
    end if;
    if v_school = '' or char_length(v_school) > 200 then
      raise exception 'the school is required' using errcode = 'PT400';
    end if;
    if v_grade = '' or char_length(v_grade) > 50 then
      raise exception 'the grade is required' using errcode = 'PT400';
    end if;
    if char_length(coalesce(v_city, '')) > 100 or char_length(coalesce(v_teacher, '')) > 100
       or char_length(coalesce(v_situation, '')) > 1000 then
      raise exception 'the text is too long' using errcode = 'PT400';
    end if;

    -- the number of the person: the caller's own for the caller, an optional one for a child
    if v_self then
      v_phone := v_own;
    elsif btrim(coalesce(v_person ->> 'phone', '')) = '' then
      v_phone := null;
    else
      v_phone := private.normalize_phone(v_person ->> 'phone');
      if v_phone is null then
        raise exception 'invalid phone number' using errcode = 'PT400';
      end if;
    end if;

    update public.profiles set first_name = v_first, last_name = v_last where id = v_pid;
    update public.students set school = v_school, grade = v_grade where profile_id = v_pid;
    if v_city is null and v_teacher is null and v_situation is null then
      delete from public.student_details where profile_id = v_pid;
    else
      insert into public.student_details (profile_id, city_part, school_teacher, situation)
      values (v_pid, v_city, v_teacher, v_situation)
      on conflict (profile_id) do update
        set city_part = excluded.city_part, school_teacher = excluded.school_teacher, situation = excluded.situation;
    end if;
    if v_phone is null then
      -- a parent's number cannot be taken away; a parent who is also a student is covered by the check above
      if not (v_pid = v_me and v_is_parent) then
        delete from public.person_phones where profile_id = v_pid;
      end if;
    else
      insert into public.person_phones (profile_id, phone) values (v_pid, v_phone)
      on conflict (profile_id) do update set phone = excluded.phone;
    end if;
    update public.profiles set profile_confirmed_at = coalesce(profile_confirmed_at, now()) where id = v_pid;

    -- a request the school made for this student that waits for the profile has it now
    for v_request in
      select r.id from public.enrolment_requests r join public.students s on s.id = r.student_id
       where s.profile_id = v_pid and r.status = 'open' and r.profile_completed_at is null
    loop
      update public.enrolment_requests
         set student_first_name = v_first, student_last_name = v_last, school = v_school, grade = v_grade,
             city_part = v_city, school_teacher = v_teacher, situation = v_situation,
             contact_phone = coalesce(v_phone, v_own)
       where id = v_request;
      update public.enrolment_requests
         set consent_at = coalesce(consent_at, now()), profile_completed_at = now()
       where id = v_request and contact_phone is not null;
      perform private.refresh_listing(v_request);
    end loop;
  end loop;

  if exists (select 1 from private.member_people(v_me) m where m.pid <> all (v_seen)) then
    raise exception 'every person has to be in the list' using errcode = 'PT400';
  end if;

  if v_own is not null then
    insert into public.person_phones (profile_id, phone) values (v_me, v_own)
    on conflict (profile_id) do update set phone = excluded.phone;
  end if;
  update public.profiles set profile_confirmed_at = coalesce(profile_confirmed_at, now()) where id = v_me;
end $$;

-- Same as before, except that the student of the form may have no last name.
create or replace function public.complete_enrolment_profile(
  p_request_id uuid, p_first_name text, p_last_name text, p_phone text, p_school text, p_grade text,
  p_city_part text default null, p_situation text default null, p_consent boolean default false,
  p_school_teacher text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_request public.enrolment_requests;
  v_phone text;
begin
  select * into v_request from public.enrolment_requests where id = p_request_id for update;
  if not found or not private.can_act_on_request(p_request_id) then
    raise exception 'request not found' using errcode = 'PT404';
  end if;
  if v_request.status <> 'open' then
    raise exception 'a teacher was already chosen' using errcode = 'PT409';
  end if;

  if btrim(coalesce(p_first_name, '')) = '' 
     or char_length(btrim(p_first_name)) > 100 or char_length(btrim(coalesce(p_last_name, ''))) > 100 then
    raise exception 'first and last name are required' using errcode = 'PT400';
  end if;
  v_phone := private.normalize_phone(p_phone);
  if v_phone is null then
    raise exception 'a valid phone number is required' using errcode = 'PT400';
  end if;
  if btrim(coalesce(p_school, '')) = '' or char_length(btrim(p_school)) > 200 then
    raise exception 'the school is required' using errcode = 'PT400';
  end if;
  if btrim(coalesce(p_grade, '')) = '' or char_length(btrim(p_grade)) > 50 then
    raise exception 'the grade is required' using errcode = 'PT400';
  end if;
  if char_length(coalesce(p_city_part, '')) > 100 or char_length(coalesce(p_situation, '')) > 1000
     or char_length(btrim(coalesce(p_school_teacher, ''))) > 100 then
    raise exception 'the text is too long' using errcode = 'PT400';
  end if;
  if v_request.source = 'signup' and v_request.consent_at is null and not coalesce(p_consent, false) then
    raise exception 'the privacy policy has to be accepted' using errcode = 'PT400';
  end if;

  update public.enrolment_requests
     set student_first_name = btrim(p_first_name),
         student_last_name = btrim(coalesce(p_last_name, '')),
         contact_phone = v_phone,
         school = btrim(p_school),
         grade = btrim(p_grade),
         city_part = nullif(btrim(coalesce(p_city_part, '')), ''),
         school_teacher = nullif(btrim(coalesce(p_school_teacher, '')), ''),
         situation = nullif(btrim(coalesce(p_situation, '')), ''),
         consent_at = case when source = 'signup' then coalesce(consent_at, now()) else consent_at end,
         profile_completed_at = coalesce(profile_completed_at, now())
   where id = p_request_id;

  if v_request.source = 'signup' then
    update public.profiles set profile_confirmed_at = coalesce(profile_confirmed_at, now())
     where id = v_request.applicant_id;
  end if;

  perform private.refresh_listing(p_request_id);
end $$;

-- Same as before, except that done notices are deleted after 30 days instead of a year.
create or replace function private.purge_old_records() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_deleted integer;
begin
  delete from public.notifications n
   where n.created_at < now() - interval '30 days'
     and (n.sent_at is not null or n.attempts >= private.max_notification_attempts());
  get diagnostics v_deleted = row_count;

  delete from private.rate_events e where e.at < now() - interval '2 days';

  -- pg_cron keeps a row for every run of every job (several thousand a day) and never deletes any
  if to_regclass('cron.job_run_details') is not null then
    execute 'delete from cron.job_run_details where coalesce(end_time, start_time) < now() - interval ''7 days''';
  end if;
  return v_deleted;
end $$;
