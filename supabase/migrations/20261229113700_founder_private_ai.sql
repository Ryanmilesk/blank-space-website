-- One adult founder's private AI scope. No account, grant, provider or existing-flow changes.
create table bs_private.founder_ai_settings(
 member uuid primary key references public.bs_members on delete cascade check(member='24388da0-736c-4bbd-887c-d19c1ddace07'),
 accepted boolean not null default false,policy text not null check(policy='founder-private-ai-v1'),epoch bigint not null default 0
);
create table bs_private.founder_ai_posts(
 id uuid primary key references bs_private.ask_talia_posts on delete cascade,
 member uuid not null references public.bs_members on delete cascade check(member='24388da0-736c-4bbd-887c-d19c1ddace07'),
 question text check(length(question) between 1 and 2000),answer text check(length(answer) between 1 and 3000),
 complete boolean not null default false,epoch bigint not null,created timestamptz not null default now()
);
create index founder_ai_history on bs_private.founder_ai_posts(member,created desc,id desc) where complete;
alter table bs_private.founder_ai_settings enable row level security;
alter table bs_private.founder_ai_posts enable row level security;
revoke all on bs_private.founder_ai_settings,bs_private.founder_ai_posts from public,anon,authenticated,service_role;
create function bs_private.founder_ai_owner(who uuid) returns boolean language sql stable set search_path='' as $$
 select who='24388da0-736c-4bbd-887c-d19c1ddace07' and coalesce(bs_private.ask_talia_adult(who),false)
 and exists(select from bs_private.admins a where a.id=who and a.is_leader)
$$;
-- Caller already holds the private-scope advisory lock. Cancel only this scope's leases.
create function bs_private.founder_ai_cancel(who uuid) returns void language plpgsql set search_path='' as $$
declare r record;
begin
 for r in select a.id,l.run from bs_private.founder_ai_posts a join bs_private.ask_talia_posts l on l.id=a.id where a.member=who and l.state='generating' loop
  perform bs_private.bs_ask_talia_gate_v2('fail',jsonb_build_object('member',who,'id',r.id,'run',r.run,'safety',false));
  update bs_private.ask_talia_posts set state='deleted',question=null,answer=null where id=r.id;
  update bs_private.founder_ai_posts set question=null,answer=null,complete=false where id=r.id;
 end loop;
end $$;
create function public.bs_founder_ai(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();rid uuid:=(p->>'id')::uuid;approved boolean;
begin
 if not coalesce(bs_private.founder_ai_owner(me),false) then raise exception 'PRIVATE_AI_DENIED';end if;
 if action is null or action not in ('status','list','accept','revoke','delete','clear') or jsonb_typeof(p) is distinct from 'object'
  or exists(select from jsonb_object_keys(p) k where k not in ('id','policy')) then raise exception 'PRIVATE_AI_DENIED';end if;
 perform pg_advisory_xact_lock(hashtextextended('founder-private-ai:'||me::text,0));
 select coalesce(s.accepted,false) into approved from bs_private.founder_ai_settings s where s.member=me;
 if action='status' then return jsonb_build_object('owner',true,'policy','founder-private-ai-v1','accepted',coalesce(approved,false));end if;
 if action='list' then return jsonb_build_object('accepted',coalesce(approved,false),'policy','founder-private-ai-v1','posts',coalesce((select jsonb_agg(x order by x.created,x.id) from (
   select a.id,a.question,a.answer,a.created from bs_private.founder_ai_posts a where a.member=me and a.complete and a.question is not null and a.answer is not null order by a.created desc,a.id desc limit 60)x),'[]'));end if;
 if action in ('accept','revoke') then
  if p->>'policy' is distinct from 'founder-private-ai-v1' then raise exception 'AI_CONSENT';end if;
  insert into bs_private.founder_ai_settings(member,accepted,policy) values(me,action='accept','founder-private-ai-v1')
   on conflict(member) do update set accepted=excluded.accepted,epoch=bs_private.founder_ai_settings.epoch+1;
  if action='revoke' then perform bs_private.founder_ai_cancel(me);end if;
 else
  if action='delete' and not exists(select from bs_private.founder_ai_posts a where a.id=rid and a.member=me) then raise exception 'PRIVATE_AI_DENIED';end if;
  -- A deletion invalidates an in-flight response that may contain the deleted context.
  perform bs_private.founder_ai_cancel(me);
  update bs_private.founder_ai_settings set epoch=epoch+1 where member=me;
  update bs_private.founder_ai_posts a set question=null,answer=null,complete=false where a.member=me and (action='clear' or a.id=rid);
  update bs_private.ask_talia_posts l set state='deleted',question=null,answer=null where exists(select from bs_private.founder_ai_posts a where a.id=l.id and a.member=me and not a.complete);
 end if;
 perform bs_private.audit_event('founder private ai '||action,coalesce(rid::text,'own-chat'),'{}');return 'true';
end $$;
create function public.bs_founder_ai_gate(action text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=(p->>'member')::uuid;rid uuid:=(p->>'id')::uuid;setting bs_private.founder_ai_settings;item bs_private.founder_ai_posts;result jsonb;context jsonb;
begin
 if action is null or action not in ('status','begin','attempt','input','complete','fail') or p ? 'project' or p ? 'messages' or p ? 'context' then raise exception 'PRIVATE_AI_DENIED';end if;
 if action<>'fail' and not coalesce(bs_private.founder_ai_owner(me),false) then raise exception 'PRIVATE_AI_DENIED';end if;
 if action='status' then return bs_private.bs_ask_talia_gate_v2('status',p);end if;
 perform pg_advisory_xact_lock(hashtextextended('founder-private-ai:'||me::text,0));
 select s.* into setting from bs_private.founder_ai_settings s where s.member=me;
 if action<>'fail' and (setting.member is null or not setting.accepted or setting.policy<>'founder-private-ai-v1') then raise exception 'AI_CONSENT';end if;
 if action='begin' then
  if p->>'consent' is distinct from 'founder-private-ai-v1' or p->>'question' is null or length(trim(p->>'question')) not between 1 and 2000 then raise exception 'AI_CONSENT';end if;
  result:=bs_private.bs_ask_talia_gate_v2(action,p||jsonb_build_object('consent','ask-talia-public-v2','question','Private AI processing'));
  -- At most one prior completed exchange, truncated to 3,000 total characters.
  select jsonb_build_array(jsonb_build_object('role','user','content',left(a.question,1000)),jsonb_build_object('role','assistant','content',left(a.answer,2000))) into context
   from bs_private.founder_ai_posts a where a.member=me and a.complete and a.question is not null and a.answer is not null order by a.created desc,a.id desc limit 1;
  insert into bs_private.founder_ai_posts(id,member,question,epoch) values(rid,me,p->>'question',setting.epoch);
  update bs_private.ask_talia_posts set question=null where id=rid;
  return result||jsonb_build_object('context',coalesce(context,'[]'));
 end if;
 select a.* into item from bs_private.founder_ai_posts a where a.id=rid and a.member=me for update;
 if not found then raise exception 'PRIVATE_AI_DENIED';end if;
 if action<>'fail' and (item.epoch<>setting.epoch or item.question is null) then raise exception 'AI_CONSENT';end if;
 result:=bs_private.bs_ask_talia_gate_v2(action,case when action='complete' then p||jsonb_build_object('answer','Private AI response') else p end);
 if action='complete' then
  if p->>'answer' is null or length(p->>'answer') not between 1 and 3000 then raise exception 'AI_DENIED';end if;
  update bs_private.founder_ai_posts set answer=p->>'answer',complete=true where id=rid;
  update bs_private.ask_talia_posts set state='deleted',question=null,answer=null where id=rid;
 elsif action='fail' then
  update bs_private.founder_ai_posts set question=null,answer=null,complete=false where id=rid;
  update bs_private.ask_talia_posts set state='deleted',question=null,answer=null where id=rid;
 end if;
 return result;
end $$;
revoke all on function bs_private.founder_ai_owner(uuid),bs_private.founder_ai_cancel(uuid) from public,anon,authenticated,service_role;
revoke all on function public.bs_founder_ai(text,jsonb) from public,anon,service_role;
grant execute on function public.bs_founder_ai(text,jsonb) to authenticated;
revoke all on function public.bs_founder_ai_gate(text,jsonb) from public,anon,authenticated;
grant execute on function public.bs_founder_ai_gate(text,jsonb) to service_role;

-- Keep private accounting IDs out of the public page's author-only submissions menu.
-- Existing public posts, history and all public/project policies are unchanged.
do $isolate$
declare src text:=pg_get_functiondef('public.bs_ask_talia_public(text,jsonb)'::regprocedure);needle text:='where author=me and state<>''deleted''';
begin
 if (length(src)-length(replace(src,needle,'')))/length(needle)<>1 then raise exception 'Public submissions contract changed: inspect before applying';end if;
 execute replace(src,needle,needle||' and not exists(select from bs_private.founder_ai_posts private_entry where private_entry.id=bs_private.ask_talia_posts.id)');
end $isolate$;
