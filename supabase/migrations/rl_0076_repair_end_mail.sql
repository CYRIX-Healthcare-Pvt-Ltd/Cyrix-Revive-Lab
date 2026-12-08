-- =====================================================================
-- Revive Lab · rl_0076 · a mail when the Revive Lab engineer ends the repair
--
-- The user, 7 Dec 2026: "send mail to ticket stakeholder eng, resp coord, Revive Lab
-- managers, stakeholders managers till project head, when a repair is completed".
-- All three endings mail (repaired, not repairable, customer denied service).
--
-- - To the field engineer who sent it (stakeholder); copies to the coordinator who
--   accepted it, the Revive Lab's managers, and the field engineer's managers up the
--   line to the ticket's BEMMP head (SW Admin → BEMMP "Head"), never past a Director; a
--   head not met on the way is copied anyway. Test logins are left out.
-- - Only endings from now on: the old revive_mail_outbox queue stays unsent.
-- - revive_end_mails holds one row per ending; the revive-mail function (KPI repo)
--   claims and sends them, called at once by pg_net and every five minutes by pg_cron.
-- =====================================================================

create table if not exists public.revive_end_mails (
  event_id   bigint primary key references public.revive_ticket_events(id) on delete cascade,
  ticket_id  uuid not null references public.revive_tickets(id) on delete cascade,
  created_at timestamptz not null default now(),
  mailed_at  timestamptz,
  mail_error text
);
alter table public.revive_end_mails enable row level security;

-- Who gets it: the field engineer, then the copies, each once, active people with a work email.
create or replace function public.revive_end_mail_people(p_ticket uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  t revive_tickets%rowtype; head uuid; m uuid; x employees%rowtype; chain jsonb := '[]'; n int := 0;
  stake jsonb; coord jsonb; mgrs jsonb;
begin
  select * into t from revive_tickets where id = p_ticket;
  select b.head_id into head from revive_bemmp_projects b where b.id = t.bemmp_id;
  select jsonb_build_object('name', e.full_name, 'ecode', e.ecode, 'email', nullif(btrim(e.work_email), ''))
    into stake from employees e where e.id = t.stakeholder_id;
  select jsonb_build_object('name', e.full_name, 'ecode', e.ecode, 'email', nullif(btrim(e.work_email), ''))
    into coord from revive_ticket_events ev join employees e on e.id = ev.actor_id
   where ev.ticket_id = t.id and ev.status = 'accepted' order by ev.at desc limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('name', e.full_name, 'ecode', e.ecode, 'email', nullif(btrim(e.work_email), '')) order by e.full_name), '[]')
    into mgrs from revive_members rm join revive_member_trcs mt on mt.employee_id = rm.employee_id
    join employees e on e.id = rm.employee_id
   where mt.trc_id = t.trc_id and rm.is_manager and e.is_active
     and e.ecode not in ('E6666', 'E7777', 'E8888', 'E9999') and e.full_name not ilike '%- test%';
  select reporting_manager_id into m from employees where id = t.stakeholder_id;
  while m is not null and n < 10 loop
    select * into x from employees where id = m;
    exit when not found;
    exit when x.designation ilike '%director%';
    if x.is_active and x.ecode not in ('E6666', 'E7777', 'E8888', 'E9999') then
      chain := chain || jsonb_build_object('name', x.full_name, 'ecode', x.ecode, 'email', nullif(btrim(x.work_email), ''));
    end if;
    exit when head is not null and x.id = head;
    m := x.reporting_manager_id; n := n + 1;
  end loop;
  -- The line never reached the head: the head is copied anyway.
  if head is not null and not exists (select 1 from jsonb_array_elements(chain) c
                                       where c->>'ecode' = (select ecode from employees where id = head)) then
    select chain || jsonb_build_object('name', e.full_name, 'ecode', e.ecode, 'email', nullif(btrim(e.work_email), ''))
      into chain from employees e where e.id = head and e.is_active;
    chain := coalesce(chain, '[]');
  end if;
  return jsonb_build_object('stakeholder', stake, 'coordinator', coord, 'lab_managers', mgrs, 'line', chain);
end $$;

-- The endings not mailed yet, claimed so each goes once (service role, from revive-mail).
create or replace function public.revive_end_mail_claim(p_limit integer default 20)
returns jsonb language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  with c as (
    select q.event_id from revive_end_mails q where q.mailed_at is null and q.mail_error is null
     order by q.created_at limit greatest(1, least(coalesce(p_limit, 20), 100)) for update skip locked
  ), u as (
    update revive_end_mails q set mailed_at = now() from c where q.event_id = c.event_id returning q.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'event_id', u.event_id, 'action', ev.action, 'note', ev.note, 'at', ev.at,
    'code', t.code, 'ticket_id', t.id, 'source_ticket_no', t.source_ticket_no, 'spare', t.spare_name,
    'equipment', t.equipment_name, 'make', t.equipment_make, 'model', t.equipment_model, 'barcode', t.equipment_barcode,
    'items', t.items, 'facility', t.facility, 'district', t.district, 'state', t.state, 'issue', t.issue, 'proposal', t.proposal,
    'created_at', t.created_at, 'accepted_at', t.accepted_at, 'lab', tr.name,
    'engineer', (select jsonb_build_object('name', e.full_name, 'ecode', e.ecode) from employees e where e.id = ev.actor_id),
    'people', revive_end_mail_people(t.id))), '[]')
    into out
  from u join revive_ticket_events ev on ev.id = u.event_id
  join revive_tickets t on t.id = u.ticket_id
  join revive_trcs tr on tr.id = t.trc_id;
  return out;
end $$;

create or replace function public.revive_end_mail_failed(p_event bigint, p_error text)
returns void language sql security definer set search_path = public as $$
  update revive_end_mails set mail_error = left(coalesce(p_error, 'failed'), 500) where event_id = p_event
$$;

create or replace function public.revive_end_mail_call()
returns bigint language sql security definer set search_path = public as $$
  select net.http_post(
    url     := 'https://ejtylrqwvxatbrifksbb.supabase.co/functions/v1/revive-mail',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-push-key', (select decrypted_secret from vault.decrypted_secrets where name = 'push_reminder_key')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 120000)
$$;

-- The engineer's last step queues it and sends it straight away.
create or replace function public.revive_end_mail_queue()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.action in ('repaired', 'not_repairable', 'customer_denied') then
    insert into revive_end_mails (event_id, ticket_id) values (new.id, new.ticket_id) on conflict do nothing;
    perform revive_end_mail_call();
  end if;
  return new;
end $$;
drop trigger if exists revive_end_mail_queue on public.revive_ticket_events;
create trigger revive_end_mail_queue after insert on public.revive_ticket_events
  for each row execute function public.revive_end_mail_queue();

revoke all on function public.revive_end_mail_people(uuid), public.revive_end_mail_claim(integer),
  public.revive_end_mail_failed(bigint, text), public.revive_end_mail_call(), public.revive_end_mail_queue()
  from public, anon, authenticated;
grant execute on function public.revive_end_mail_claim(integer), public.revive_end_mail_failed(bigint, text) to service_role;

select cron.unschedule(jobid) from cron.job where jobname = 'revive-mail';
select cron.schedule('revive-mail', '*/5 * * * *', $$select public.revive_end_mail_call()$$);
