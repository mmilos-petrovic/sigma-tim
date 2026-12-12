-- The administrator may take a request out of the list of the unassigned also when it belongs to a student who has a record
-- (one a teacher added, or one who was left without a teacher): the request is turned down, the student stays. Same as before
-- apart from that.
create or replace function public.reject_enrolment(p_request_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = 'PT403';
  end if;
  update public.enrolment_requests set status = 'rejected'
   where id = p_request_id and status in ('open', 'chosen')
   returning id into v_id;
  if not found then
    raise exception 'request not found' using errcode = 'PT404';
  end if;
  delete from public.enrolment_offers where request_id = p_request_id;
end $$;
