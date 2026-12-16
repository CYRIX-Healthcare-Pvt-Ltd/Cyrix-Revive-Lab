-- rl_0079: an Observer sees Components (the user, 16 Dec: "for observer we need component tab also … stock, spending
-- and scrap"), view only, for the Revive Labs ticked for them. Stock and scrap were readable already (their labs,
-- their tickets); a stock request with no ticket now is too, so Spending is whole.
create or replace function public.revive_can_see_part(p_request_id uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select exists (
    select 1 from revive_part_requests r
     where r.id = p_request_id
       and case when r.ticket_id is not null then revive_can_see(r.ticket_id)
                else r.requested_by = current_employee_id()
                  or revive_runs_trc(r.trc_id)
                  or revive_manages_trc(r.trc_id)
                  or (revive_passed_to_purchase(r.route, r.status, r.declined_by, r.trc_id) and revive_buys_for(r.trc_id))
                  or (exists (select 1 from revive_members m where m.employee_id = current_employee_id() and m.is_observer)
                      and r.trc_id = any(revive_my_trc_ids()))
           end)
$function$;
