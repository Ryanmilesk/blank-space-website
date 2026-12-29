create table bs_private.control_report_links(report uuid not null references public.bs_reports on delete cascade,project uuid not null references bs_private.projects on delete cascade,message bigint not null references bs_private.project_messages on delete cascade,reporter uuid not null,reason text not null check(length(reason) between 8 and 500),primary key(reporter,message));
create table bs_private.control_dispositions(category text,reference text,actor uuid,reason text not null,stamp timestamptz not null default now(),primary key(category,reference));
create table bs_private.control_case_leases(actor uuid,session_id uuid,category text,reference text,epoch bigint not null,expires timestamptz not null,primary key(actor,session_id,category,reference));
alter table bs_private.control_report_links enable row level security;alter table bs_private.control_dispositions enable row level security;alter table bs_private.control_case_leases enable row level security;
revoke all on bs_private.control_report_links,bs_private.control_dispositions,bs_private.control_case_leases from public,anon,authenticated;
-- Preserve the existing one-member-case uniqueness: further message reports add private provenance and reopen that case without replacing its history.
-- Use the existing authoritative project chat permission checks, never a client membership flag.
create function public.bs_project_chat_report(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare visible jsonb;msg jsonb;rid uuid;why text:=trim(p->>'reason');
begin
 visible:=public.bs_project_chat('list',jsonb_build_object('project',p->>'project','before',(p->>'message')::bigint+1));
 select x into msg from jsonb_array_elements(visible->'messages') x where x->>'id'=p->>'message';
 if msg is null or msg->>'author'=auth.uid()::text or why is null or length(why) not between 8 and 500 then raise exception 'CC_DENIED';end if;
 select report into rid from bs_private.control_report_links where reporter=auth.uid() and message=(p->>'message')::bigint;
 if found then return to_jsonb(rid);end if;
 perform bs_private.rate_limit('project report','10 seconds');
 insert into public.bs_reports(reporter,member_id,reason) values(auth.uid(),(msg->>'author')::uuid,why) on conflict(reporter,member_id) do update set resolved=false returning id into rid;
 insert into bs_private.control_report_links(report,project,message,reporter,reason) values(rid,(p->>'project')::uuid,(p->>'message')::bigint,auth.uid(),why);return to_jsonb(rid);
end $$;
do $$
declare def text:=pg_get_functiondef('public.bs_control(text,jsonb)'::regprocedure);needle text:='case when r.post_id is null then ''Profiles''';
begin
 if position(needle in def)=0 then raise exception 'Core report classification changed; inspect migration';end if;
 def:=replace(def,'where r.id=(p->>''id'')::uuid and not r.resolved and not b.directed','where r.id=(p->>''id'')::uuid and r.reporter<>auth.uid() and not r.resolved and not b.directed');
 execute replace(def,needle,'case when exists(select from bs_private.control_report_links z where z.report=r.id) then ''Projects'' when r.post_id is null then ''Profiles''');
end $$;
create function public.bs_control_reports(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare e bigint;cat text:=p->>'category';ref text:=p->>'reference';why text:=trim(p->>'reason');result jsonb;
begin
 e:=bs_private.control_guard();
 if action='index' then return public.bs_control('moderation_index','{}');end if;
 if cat not in ('Profiles','Posts','Media','Games','Shop','Voice','Projects','DM','AI') or cat is null or why is null or length(why) not between 8 and 200 or ref is null then raise exception 'CC_INVALID';end if;
 if action='open' then
  if cat in ('Profiles','Posts','Projects') then
   select jsonb_build_object('reference',r.id,'category',cat,'status',case when r.resolved then 'reviewed' else 'reported' end,
    'details',case when r.post_id is not null and not b.directed and not b.restricted and b.parent_id is null and not bs_private.control_protected(b.author) and (b.kind<>'chat' or b.title='') then left(b.body,500)
      when r.post_id is null and m.discoverable and not m.suspended and bs_private.allowed(m.id) and not bs_private.control_protected(m.id) and not exists(select from bs_private.control_report_links l where l.report=r.id) then m.display_name||' · '||m.bio
      else 'Private/protected content is not delegated. Use the existing authorized founder or project-membership workflow.' end,
    'restricted',coalesce(b.directed or b.restricted or b.parent_id is not null or (b.kind='chat' and b.title<>'') or bs_private.control_protected(b.author),not coalesce(m.discoverable and not m.suspended and bs_private.allowed(m.id) and not bs_private.control_protected(m.id),false)) or exists(select from bs_private.control_report_links l where l.report=r.id),
    'can_respond',not r.resolved and r.reporter<>auth.uid() and not exists(select from bs_private.control_report_links l where l.report=r.id) and not bs_private.control_protected(coalesce(b.author,m.id)) and case when r.post_id is null then coalesce(m.discoverable and not m.suspended and bs_private.allowed(m.id),false) else not b.directed and not b.restricted and b.parent_id is null and (b.kind<>'chat' or b.title='') end) into result
   from public.bs_reports r left join public.bs_posts b on b.id=r.post_id left join public.bs_members m on m.id=r.member_id where r.id=ref::uuid and cat=case when exists(select from bs_private.control_report_links l where l.report=r.id) then 'Projects' when r.post_id is null then 'Profiles' when b.kind='project' then 'Projects' else 'Posts' end;
  elsif cat in ('Media','Games','Shop') then
   select jsonb_build_object('reference',id,'category',cat,'status',case when reviewed is null then 'reported' else 'reviewed' end,'details',category||' · '||details,'restricted',false,'can_respond',reviewed is null and reporter<>auth.uid()) into result
    from bs_private.concerns where id=ref::uuid and kind=case cat when 'Shop' then 'item' when 'Media' then 'image' else 'game' end;
   if result is null and cat='Games' then select jsonb_build_object('reference',id,'category',cat,'details',reason,'restricted',false,'can_respond',not resolved and reporter<>auth.uid()) into result from bs_private.activity_reports where id=ref::uuid;end if;
  elsif cat='Voice' then select jsonb_build_object('reference',id,'category',cat,'details',reason,'restricted',false,'can_respond',not resolved and reporter<>auth.uid()) into result from bs_private.voice_reports where id=ref::uuid;
  elsif cat='DM' then select jsonb_build_object('reference',id,'category',cat,'restricted',true,'can_respond',false,'details','DM content and investigation actions are founder-only. No message, participant or conversation data is included.') into result from bs_private.dm_reports where id=ref::uuid;
  elsif cat='AI' then select jsonb_build_object('reference',c.id,'category',cat,'restricted',c.state<>'published','details',case when c.state='published' then left(c.question||E'\n'||c.answer,3500) else 'Content no longer public; existing authorized founder review required.' end,'can_respond',c.state='published' and not bs_private.control_protected(c.author)) into result from bs_private.ask_talia_posts c where c.id=ref::uuid and exists(select from bs_private.ask_talia_reports r where r.post=c.id);
  end if;
  if result is null then raise exception 'CC_DENIED';end if;
  insert into bs_private.control_case_leases(actor,session_id,category,reference,epoch,expires) values(auth.uid(),(auth.jwt()->>'session_id')::uuid,cat,ref,e,now()+interval '10 minutes') on conflict(actor,session_id,category,reference) do update set expires=excluded.expires,epoch=excluded.epoch;
  perform bs_private.audit_event('control.report.read',cat||':'||ref,jsonb_build_object('reason',why));return result;
 end if;
 if not exists(select from bs_private.control_case_leases where actor=auth.uid() and session_id::text=auth.jwt()->>'session_id' and category=cat and reference=ref and epoch=e and expires>now()) then raise exception 'CC_DENIED';end if;
 if action='escalate' then
  insert into bs_private.control_dispositions(category,reference,actor,reason) values(cat,ref,auth.uid(),why) on conflict(category,reference) do update set actor=excluded.actor,reason=excluded.reason,stamp=now();
 elsif action='respond' then
  if cat in ('DM','Projects') then raise exception 'CC_DENIED';end if;
  if cat in ('Profiles','Posts') then
   update public.bs_reports r set resolved=true where r.id=ref::uuid and not r.resolved and r.reporter<>auth.uid() and not exists(select from bs_private.control_report_links l where l.report=r.id)
    and not bs_private.control_protected(coalesce(r.member_id,(select author from public.bs_posts where id=r.post_id))) and ((r.post_id is null and exists(select from public.bs_members m where m.id=r.member_id and m.discoverable and not m.suspended and bs_private.allowed(m.id))) or exists(select from public.bs_posts b where b.id=r.post_id and not b.directed and not b.restricted and b.parent_id is null and (b.kind<>'chat' or b.title='')));
  elsif cat in ('Media','Shop','Games') then
   if length(trim(p->>'response')) not between 3 and 500 or p->>'response' is null then raise exception 'CC_INVALID';end if;
   update bs_private.concerns set response=trim(p->>'response'),reviewed=now() where id=ref::uuid and reviewed is null and reporter<>auth.uid() and kind=case cat when 'Media' then 'image' when 'Shop' then 'item' else 'game' end;
   if not found and cat='Games' then update bs_private.activity_reports set resolved=true where id=ref::uuid and not resolved and reporter<>auth.uid();end if;
  elsif cat='Voice' then update bs_private.voice_reports set resolved=true where id=ref::uuid and not resolved and reporter<>auth.uid();
  elsif cat='AI' then update bs_private.ask_talia_posts set state='removed',question=null,answer=null where id=ref::uuid and state='published' and not bs_private.control_protected(author) and exists(select from bs_private.ask_talia_reports where post=ref::uuid);
  else raise exception 'CC_DENIED';end if;
  if not found then raise exception 'CC_DENIED';end if;
 else raise exception 'CC_DENIED';end if;
 perform bs_private.audit_event('control.report.'||action,cat||':'||ref,jsonb_build_object('reason',why));return 'true';
end $$;
revoke all on function public.bs_project_chat_report(jsonb),public.bs_control_reports(text,jsonb) from public,anon;
grant execute on function public.bs_project_chat_report(jsonb),public.bs_control_reports(text,jsonb) to authenticated;
