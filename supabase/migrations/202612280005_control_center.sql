-- Isolated capability; does NOT change founder/admin/staff roles or their endpoints.
create table bs_private.control_operator(
 id boolean primary key default true check(id),member uuid not null unique references public.bs_members on delete cascade,
 active boolean not null default false,epoch bigint not null default 0,changed timestamptz not null default now()
);
create table bs_private.control_state(id boolean primary key default true check(id),version bigint not null default 0);
insert into bs_private.control_state(id) values(true);
create table bs_private.control_drafts(
 id uuid primary key default gen_random_uuid(),actor uuid not null,session_id uuid not null,epoch bigint not null,
 base bigint not null,patch jsonb not null,before_value jsonb not null,reason text not null,expires timestamptz not null default now()+interval '10 minutes',used boolean not null default false
);
create table bs_private.control_versions(
 version bigint primary key,actor uuid not null,created timestamptz not null default now(),patch jsonb not null,before_value jsonb not null,after_value jsonb not null
);
alter table bs_private.control_operator enable row level security;
alter table bs_private.control_state enable row level security;
alter table bs_private.control_drafts enable row level security;
alter table bs_private.control_versions enable row level security;
revoke all on bs_private.control_operator,bs_private.control_state,bs_private.control_drafts,bs_private.control_versions from public,anon,authenticated;

create function bs_private.control_fresh_mfa() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(auth.jwt()->>'aal'='aal2',false) and exists(
  select from auth.sessions s join auth.mfa_factors f on f.id=s.factor_id and f.user_id=s.user_id
  join auth.mfa_amr_claims a on a.session_id=s.id and a.authentication_method='totp'
  where s.id::text=auth.jwt()->>'session_id' and s.user_id=auth.uid() and s.aal::text='aal2'
   and (s.not_after is null or s.not_after>now()) and f.status::text='verified' and f.factor_type::text='totp'
   and a.updated_at between now()-interval '10 minutes' and now()+interval '30 seconds'
 ) and exists(select from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]')) j
  where j->>'method'='totp' and (j->>'timestamp')::numeric between extract(epoch from now()-interval '10 minutes') and extract(epoch from now()+interval '30 seconds'))
$$;
create function bs_private.control_guard() returns bigint language plpgsql security definer set search_path='' as $$
declare assignment bs_private.control_operator;
begin
 if not bs_private.active_member() or not bs_private.verified() then raise exception 'CC_DENIED';end if;
 select * into assignment from bs_private.control_operator where id and member=auth.uid() for share;
 if not found or not assignment.active then raise exception 'CC_DENIED';end if;
 if not bs_private.control_fresh_mfa() then raise exception 'CC_MFA_REQUIRED';end if;
 return assignment.epoch;
end $$;
create function bs_private.control_protected(who uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from bs_private.admins where id=who) or exists(select from bs_private.staff where member=who)
  or exists(select from bs_private.control_operator where member=who)
$$;
create function bs_private.control_patch(p jsonb) returns jsonb language plpgsql set search_path='' as $$
begin
 if p->>'kind'='feature' and p->>'key' in ('learning','event','announcement','project','idea','suggestion') and jsonb_typeof(p->'enabled')='boolean'
  and not exists(select from jsonb_object_keys(p) k where k not in ('kind','key','enabled')) then return p;
 elsif p->>'kind'='space' and p->>'accent'~'^#[0-9A-Fa-f]{6}$' and length(p->>'intro')<=500 and p->>'intro' is not null
  and not exists(select from jsonb_object_keys(p) k where k not in ('kind','slug','accent','intro')) then return p;
 end if;
 raise exception 'CC_INVALID';
end $$;
create function bs_private.control_value(p jsonb) returns jsonb language plpgsql set search_path='' as $$
declare v jsonb;
begin
 if p->>'kind'='feature' then
  select jsonb_build_object('kind','feature','key',kind,'enabled',enabled) into v from public.bs_features where kind=p->>'key' for update;
 else
  select jsonb_build_object('kind','space','slug',slug,'accent',accent,'intro',intro) into v from bs_private.spaces where slug=p->>'slug' for update;
 end if;
 if v is null then raise exception 'CC_INVALID';end if;return v;
end $$;
create function public.bs_control_assignment(action text,reason text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not public.bs_is_leader() then raise exception 'CC_DENIED';end if;
 if not bs_private.control_fresh_mfa() then raise exception 'CC_MFA_REQUIRED';end if;
 if action not in ('activate','revoke') or action is null or length(trim(reason)) not between 8 and 200 or reason is null then raise exception 'CC_INVALID';end if;
 if action='activate' and not exists(select from bs_private.control_operator o join auth.users u on u.id=o.member
   join public.bs_members m on m.id=o.member where not m.suspended and u.email_confirmed_at is not null
   and exists(select from auth.mfa_factors f where f.user_id=o.member and f.status::text='verified' and f.factor_type::text='totp')
   and not exists(select from bs_private.admins a where a.id=o.member)) then raise exception 'CC_ENROLL_FIRST';end if;
 update bs_private.control_operator set active=(action='activate'),epoch=epoch+1,changed=now() where id;
 if not found then raise exception 'CC_NOT_ASSIGNED';end if;
 perform bs_private.audit_event('control.operator.'||action,'designated operator',jsonb_build_object('reason',reason));return 'true';
end $$;
create function public.bs_control(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare epoch_now bigint;ver bigint;patch jsonb;before_v jsonb;after_v jsonb;draft bs_private.control_drafts;rid uuid;reason text:=trim(p->>'reason');
begin
 if not bs_private.active_member() or not bs_private.verified() then raise exception 'CC_DENIED';end if;
 if action='status' then return jsonb_build_object('assigned',exists(select from bs_private.control_operator where member=auth.uid()),
  'active',exists(select from bs_private.control_operator where member=auth.uid() and active),'founder',public.bs_is_leader(),'fresh_mfa',bs_private.control_fresh_mfa(),'operator_active',case when public.bs_is_leader() and bs_private.control_fresh_mfa() then (select active from bs_private.control_operator where id) else null end);end if;
 epoch_now:=bs_private.control_guard(); -- Every privileged read AND mutation checks live assignment/MFA.
 if action='overview' then return jsonb_build_object('members',(select count(*) from public.bs_members),'public_posts',(select count(*) from public.bs_posts where not removed and not directed and not restricted),
  'database_reachable',true,'server_time',now(),'ai',(select jsonb_build_object('provider_calls',provider_calls,'founder_provider_calls',founder_provider_calls,'member_requests_reserved',requests,'founder_requests_reserved',founder_requests) from bs_private.ask_talia_days where day=(now() at time zone 'UTC')::date));
 elsif action='settings' then return jsonb_build_object('version',(select version from bs_private.control_state where id),
  'features',(select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'enabled',enabled) order by kind),'[]') from public.bs_features where kind in ('learning','event','announcement','project','idea','suggestion')),
  'spaces',(select coalesce(jsonb_agg(jsonb_build_object('slug',slug,'name',name,'accent',accent,'intro',intro) order by position),'[]') from bs_private.spaces),
  'history',(select coalesce(jsonb_agg(x order by version desc),'[]') from (select version,created,patch,before_value,after_value from bs_private.control_versions order by version desc limit 20)x));
 elsif action='moderation_index' then
  return (with refs as (
   select r.id::text as reference,case when r.post_id is null then 'Profiles' when b.kind='project' then 'Projects' else 'Posts' end as category,
    case when r.resolved then 'reviewed' else 'reported' end as status,r.created_at as stamp,
    coalesce(r.post_id is not null and not b.directed and not b.restricted and b.parent_id is null and (b.kind<>'chat' or b.title='') and not bs_private.control_protected(b.author),false) as reviewable
    from public.bs_reports r left join public.bs_posts b on b.id=r.post_id
   union all select id::text,case kind when 'game' then 'Games' when 'item' then 'Shop' else 'Media' end,case when reviewed is null then 'reported' else 'reviewed' end,submitted,false from bs_private.concerns
   union all select id::text,'Games',case when resolved then 'reviewed' else 'reported' end,created_at,false from bs_private.activity_reports
   union all select id::text,'Voice',case when resolved then 'reviewed' else 'reported' end,created_at,false from bs_private.voice_reports
   union all select r.id::text,'DM',case when exists(select from bs_private.dm_reviews v where v.report=r.id) then 'reviewed' else 'reported' end,r.created,false from bs_private.dm_reports r
   union all select r.post::text,'AI',case when b.state in ('removed','deleted','rejected') then 'reviewed' else 'reported' end,r.created,false from bs_private.ask_talia_reports r join bs_private.ask_talia_posts b on b.id=r.post
  ) select jsonb_build_object('counts',(select coalesce(jsonb_object_agg(category,n),'{}') from (select category,count(*) n from refs where status='reported' group by category)c),
    'references',(select coalesce(jsonb_agg(x order by stamp desc),'[]') from (select * from refs order by stamp desc limit 100)x)));
 elsif action='case' then
  if reason is null or length(reason) not between 8 and 200 then raise exception 'CC_INVALID';end if;
  select jsonb_build_object('id',r.id,'reason',r.reason,'post',b.id,'title',b.title,'body',left(b.body,500)) into before_v
   from public.bs_reports r join public.bs_posts b on b.id=r.post_id where r.id=(p->>'id')::uuid
    and not r.resolved and not b.directed and not b.restricted and b.parent_id is null and (b.kind<>'chat' or b.title='') and not bs_private.control_protected(b.author);
  if before_v is null then raise exception 'CC_DENIED';end if;
  perform bs_private.audit_event('control.case.read',p->>'id',jsonb_build_object('reason',reason));return before_v;
 elsif action='audit' then return coalesce((select jsonb_agg(x order by id desc) from (
  select id,action,target,occurred_at from bs_private.audit where action like 'control.%' order by id desc limit 30)x),'[]');
 elsif action in ('preview','preview_rollback') then
  perform bs_private.rate_limit('control preview','1 second');
  if reason is null or length(reason) not between 8 and 200 then raise exception 'CC_INVALID';end if;
  perform pg_advisory_xact_lock(hashtextextended('control.settings',0));
  select version into ver from bs_private.control_state where id for update;
  if (p->>'version')::bigint is distinct from ver then raise exception 'CC_CONFLICT';end if;
  if action='preview_rollback' then
   select before_value into patch from bs_private.control_versions where version=ver;
   if not found then raise exception 'CC_INVALID';end if;
  else patch:=p->'patch';end if;
  patch:=bs_private.control_patch(patch);before_v:=bs_private.control_value(patch);
  if action='preview_rollback' and before_v is distinct from (select after_value from bs_private.control_versions where version=ver) then raise exception 'CC_CONFLICT';end if;
  delete from bs_private.control_drafts where expires<now();
  insert into bs_private.control_drafts(actor,session_id,epoch,base,patch,before_value,reason)
   values(auth.uid(),(auth.jwt()->>'session_id')::uuid,epoch_now,ver,patch,before_v,reason) returning id into rid;
  perform bs_private.audit_event('control.preview',rid::text,'{}');return jsonb_build_object('draft',rid,'version',ver,'before',before_v,'after',patch);
 elsif action='publish' then
  perform bs_private.rate_limit('control publish','1 second');
  perform pg_advisory_xact_lock(hashtextextended('control.settings',0));
  select version into ver from bs_private.control_state where id for update;
  select * into draft from bs_private.control_drafts where id=(p->>'draft')::uuid for update;
  if not found or draft.actor<>auth.uid() or draft.session_id::text is distinct from auth.jwt()->>'session_id' or draft.epoch<>epoch_now or draft.used or draft.expires<=now() then raise exception 'CC_DENIED';end if;
  patch:=bs_private.control_patch(draft.patch);before_v:=bs_private.control_value(patch);
  if draft.base<>ver or draft.before_value is distinct from before_v then raise exception 'CC_CONFLICT';end if;
  if patch->>'kind'='feature' then update public.bs_features set enabled=(patch->>'enabled')::boolean,reason=draft.reason where kind=patch->>'key';
  else update bs_private.spaces set accent=patch->>'accent',intro=patch->>'intro' where slug=patch->>'slug';end if;
  after_v:=bs_private.control_value(patch);ver:=ver+1;
  update bs_private.control_state set version=ver where id;
  update bs_private.control_drafts set used=true where id=draft.id;
  insert into bs_private.control_versions(version,actor,patch,before_value,after_value) values(ver,auth.uid(),patch,before_v,after_v);
  perform bs_private.audit_event('control.publish',ver::text,jsonb_build_object('kind',patch->>'kind'));return jsonb_build_object('version',ver);
 elsif action in ('resolve_report','remove_reported_post') then
  perform bs_private.rate_limit('control moderation','1 second');
  if reason is null or length(reason) not between 8 and 200 then raise exception 'CC_INVALID';end if;
  select b.id into rid from public.bs_reports r join public.bs_posts b on b.id=r.post_id
   where r.id=(p->>'id')::uuid and not r.resolved and not b.directed and not b.restricted and b.parent_id is null
    and (b.kind<>'chat' or b.title='') and not bs_private.control_protected(b.author) for update of r,b;
  if not found then raise exception 'CC_DENIED';end if;
  if action='remove_reported_post' then update public.bs_posts set removed=true where id=rid;end if;
  update public.bs_reports set resolved=true where id=(p->>'id')::uuid;
  perform bs_private.audit_event('control.'||action,rid::text,jsonb_build_object('reason',reason));return 'true';
 end if;
 raise exception 'CC_DENIED';
end $$;
revoke all on function bs_private.control_fresh_mfa(),bs_private.control_guard(),bs_private.control_protected(uuid),bs_private.control_patch(jsonb),bs_private.control_value(jsonb) from public,anon,authenticated;
revoke all on function public.bs_control(text,jsonb),public.bs_control_assignment(text,text) from public,anon;
grant execute on function public.bs_control(text,jsonb),public.bs_control_assignment(text,text) to authenticated;
