-- rl_0078 (11 Dec): the repair-end mail's copy line stops below a Vice President as it does below a Director (the user,
-- 11 Dec: "VP Dont need to receive it"). Mohandas N, Vice President BEMP, was copied where the line found no project head
-- (Pvt has none). A head who is not in the line is still copied.

CREATE OR REPLACE FUNCTION public.revive_end_mail_people(p_ticket uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    exit when x.designation ilike '%director%' or x.designation ilike '%vice president%' or x.designation ~* '\mvp\M';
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
end $function$;
