-- Additive case adapter only. No member roles, existing RPCs, policies or content are changed.
create function public.bs_control_showcase(action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();epoch_now bigint;founder_mode boolean:=coalesce(public.bs_is_leader(),false);
 report_id uuid;post_id uuid;post_day date;entry bs_private.code_showcase_entries;
 report_row bs_private.code_showcase_reports;why text:=btrim(p->>'reason');restricted boolean;lease_ref text;
begin
 if me is null or not coalesce(bs_private.active_member(),false) or not coalesce(bs_private.verified(),false) then raise exception 'CC_DENIED';end if;
 if founder_mode then
  if not bs_private.control_fresh_mfa() then raise exception 'CC_MFA_REQUIRED';end if;
  epoch_now:=0; -- Founder is never assigned/promoted to operator.
 else epoch_now:=bs_private.control_guard();end if;
 if action is null or action not in ('index','open','resolve','remove') or jsonb_typeof(p) is distinct from 'object'
  or exists(select from jsonb_object_keys(p) k where not(k=any(case action when 'index' then array[]::text[] when 'open' then array['reference','reason'] else array['reference','reason','revision'] end))) then raise exception 'CC_INVALID';end if;
 if action='index' then
  return jsonb_build_object('counts',jsonb_build_object('Code Showcase',(select count(*) from bs_private.code_showcase_reports r where not r.resolved)),
   'references',coalesce((select jsonb_agg(x order by x.stamp,x.reference) from (
    select r.id::text as reference,'Code Showcase'::text as category,'reported'::text as status,r.created as stamp,false as reviewable
    from bs_private.code_showcase_reports r where not r.resolved order by r.created,r.id limit 50)x),'[]'::jsonb));
 end if;
 if why is null or length(why) not between 8 and 200 or p->>'reference' is null
  or p->>'reference' !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' then raise exception 'CC_INVALID';end if;
 report_id:=(p->>'reference')::uuid;
 select r.post,e.day into post_id,post_day from bs_private.code_showcase_reports r join bs_private.code_showcase_entries e on e.id=r.post where r.id=report_id;
 if not found then raise exception 'CC_DENIED';end if;
 -- Same lock order as the authoritative Showcase write path, including highlight withdrawal.
 if action<>'open' then perform pg_advisory_xact_lock(hashtextextended('code-showcase-day:'||post_day,0));end if;
 select e.* into entry from bs_private.code_showcase_entries e where e.id=post_id for update;
 select r.* into report_row from bs_private.code_showcase_reports r where r.id=report_id for update;
 if report_row.resolved then raise exception 'CC_CONFLICT';end if;
 restricted:=bs_private.control_protected(entry.author) or not exists(select from public.bs_members m where m.id=entry.author and not m.suspended)
  or not coalesce(bs_private.allowed(entry.author),false);
 lease_ref:=report_id::text||':'||entry.revision::text;
 if action='open' then
  insert into bs_private.control_case_leases(actor,session_id,category,reference,epoch,expires)
   values(me,(auth.jwt()->>'session_id')::uuid,'Code Showcase',lease_ref,epoch_now,now()+interval '10 minutes')
   on conflict(actor,session_id,category,reference) do update set epoch=excluded.epoch,expires=excluded.expires;
  perform bs_private.audit_event('control.showcase.read',report_id::text,jsonb_build_object('reason',why));
  return jsonb_build_object('reference',report_id,'revision',entry.revision::text,'restricted',restricted,
   'details',case when restricted then 'Private/protected content is not delegated. Use existing authorized founder moderation.' else report_row.reason end,
   'title',case when not restricted then entry.title end,'language',case when not restricted then entry.language end,
   'description',case when not restricted and not entry.deleted then entry.description end,'code',case when not restricted and not entry.deleted then entry.code end,
   'deleted',entry.deleted,'removed',entry.removed,'can_resolve',not restricted and report_row.reporter<>me,
   'can_remove',not restricted and report_row.reporter<>me and not entry.deleted and not entry.removed);
 end if;
 if restricted or report_row.reporter=me then raise exception 'CC_DENIED';end if;
 if p->>'revision' is null or p->>'revision' !~ '^[1-9][0-9]{0,18}$' or entry.revision::text is distinct from p->>'revision' then raise exception 'CC_CONFLICT';end if;
 if not exists(select from bs_private.control_case_leases l where l.actor=me and l.session_id::text=auth.jwt()->>'session_id'
  and l.category='Code Showcase' and l.reference=lease_ref and l.epoch=epoch_now and l.expires>now()) then raise exception 'CC_DENIED';end if;
 perform bs_private.rate_limit('control showcase decision','1 second');
 if action='remove' then
  if entry.deleted or entry.removed then raise exception 'CC_CONFLICT';end if;
  update bs_private.code_showcase_entries e set removed=true,revision=e.revision+1,updated=now() where e.id=post_id;
  -- Existing trigger withdraws any Code of the Day. Other reports are not silently resolved.
 else update bs_private.code_showcase_reports r set resolved=true where r.id=report_id and not r.resolved;end if;
 delete from bs_private.control_case_leases l where l.actor=me and l.session_id::text=auth.jwt()->>'session_id' and l.category='Code Showcase' and l.reference=lease_ref;
 perform bs_private.audit_event('control.showcase.'||action,report_id::text,jsonb_build_object('reason',why,'post',post_id,'reviewed_revision',entry.revision));
 return jsonb_build_object('resolved',action='resolve','removed',action='remove');
end $$;
revoke all on function public.bs_control_showcase(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.bs_control_showcase(text,jsonb) to authenticated;
