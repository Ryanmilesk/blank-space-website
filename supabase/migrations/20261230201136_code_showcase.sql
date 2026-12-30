-- Member-only inert code. No legacy post policies, roles, project code or runtime changes.
create table bs_private.code_showcase_entries(
 id uuid primary key,author uuid not null references public.bs_members on delete cascade,
 day date not null default (now() at time zone 'UTC')::date,
 title text not null check(length(btrim(title,E' \t\r\n')) between 1 and 100),
 language text not null check(language in ('Python','JavaScript','TypeScript','HTML','CSS','SQL','Java','C','C++','C#','Go','Rust','PHP','Ruby','Bash','Kotlin','Swift','Other')),
 description text not null check(length(description)<=400),code text,
 revision bigint not null default 1 check(revision>0),removed boolean not null default false,deleted boolean not null default false,
 created timestamptz not null default now(),updated timestamptz not null default now(),
 check(day=(created at time zone 'UTC')::date),check((deleted and code is null) or (not deleted and code is not null and length(btrim(code,E' \t\r\n')) between 1 and 12000 and octet_length(code)<=48000)),
 unique(id,day)
);
create index code_showcase_daily on bs_private.code_showcase_entries(day,created desc,id);
create table bs_private.code_showcase_features(
 day date primary key,post uuid,post_revision bigint,version bigint not null default 0 check(version>=0),
 selected_by uuid references public.bs_members on delete set null,changed timestamptz not null default now(),
 foreign key(post,day) references bs_private.code_showcase_entries(id,day) on delete set null(post),
 check((post is null)=(post_revision is null))
);
create table bs_private.code_showcase_reports(
 id uuid primary key default gen_random_uuid(),post uuid not null references bs_private.code_showcase_entries on delete cascade,
 reporter uuid not null references public.bs_members on delete cascade,reason text not null check(length(trim(reason)) between 3 and 500),
 created timestamptz not null default now(),resolved boolean not null default false,unique(post,reporter)
);
create index code_showcase_open_reports on bs_private.code_showcase_reports(created) where not resolved;
alter table bs_private.code_showcase_entries enable row level security;
alter table bs_private.code_showcase_features enable row level security;
alter table bs_private.code_showcase_reports enable row level security;
revoke all on bs_private.code_showcase_entries,bs_private.code_showcase_features,bs_private.code_showcase_reports from public,anon,authenticated,service_role;

create function bs_private.code_showcase_safe(text_body text) returns boolean language sql immutable set search_path='' as $safe$
 select text_body is not null and text_body !~ '(?i)(-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|\meyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}|\m(ghp_|github_pat_|gsk_|sk-)[A-Za-z0-9_-]{16,}|\mAKIA[A-Z0-9]{16}|(api[_-]?key|access[_-]?token|secret|password)[[:space:]]*[:=][[:space:]]*[''" ]*[A-Za-z0-9_/+.-]{20,}|Bearer[[:space:]]+[A-Za-z0-9_/+.-]{20,})'
$safe$;
create function bs_private.code_showcase_visible(pid uuid) returns boolean language sql stable set search_path='' as $$
 select bs_private.active_member() and bs_private.enabled('chat') and exists(
  select from bs_private.code_showcase_entries e join public.bs_members m on m.id=e.author
  where e.id=pid and (public.bs_is_admin() or (not m.suspended and bs_private.allowed(e.author)))
   and (not e.deleted or public.bs_is_admin()) and (not e.removed or e.author=auth.uid() or public.bs_is_admin())
 )
$$;
create function bs_private.code_showcase_json(pid uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',e.id,'day',e.day,'title',e.title,'language',e.language,'description',e.description,'code',e.code,
  'revision',e.revision,'created',e.created,'updated',e.updated,'removed',e.removed,'deleted',e.deleted,'mine',e.author=auth.uid(),
  'author',jsonb_build_object('id',e.author,'discoverable',m.discoverable and not m.suspended,
   'name',case when m.discoverable or e.author=auth.uid() or public.bs_is_admin() then m.display_name else 'Community member' end,
   'username',case when m.discoverable or e.author=auth.uid() or public.bs_is_admin() then m.username else null end,
   'avatar',case when m.discoverable or e.author=auth.uid() or public.bs_is_admin() then m.avatar else null end))
 from bs_private.code_showcase_entries e join public.bs_members m on m.id=e.author
 where e.id=pid and bs_private.code_showcase_visible(e.id)
$$;
create function bs_private.code_showcase_withdraw() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' or new.revision<>old.revision or new.removed or new.deleted then
  update bs_private.code_showcase_features set post=null,post_revision=null,version=version+1,changed=now() where post=old.id;
 end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
create trigger code_showcase_withdraw before update or delete on bs_private.code_showcase_entries for each row execute function bs_private.code_showcase_withdraw();
revoke all on function bs_private.code_showcase_safe(text),bs_private.code_showcase_visible(uuid),bs_private.code_showcase_json(uuid),bs_private.code_showcase_withdraw() from public,anon,authenticated,service_role;

create function public.bs_code_showcase(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();mod boolean;pid uuid;item bs_private.code_showcase_entries;feature bs_private.code_showcase_features;
 selected_day date;today date:=(now() at time zone 'UTC')::date;page_offset integer;result jsonb;report_id uuid;
begin
 if not coalesce(bs_private.active_member(),false) or not bs_private.enabled('chat') then raise exception 'CODE_DENIED';end if;
 mod:=coalesce(public.bs_is_admin(),false);
 if action is null or action not in ('list','get','publish','edit','delete','feature','moderate','report','reports','resolve') or jsonb_typeof(p) is distinct from 'object'
  or exists(select from jsonb_object_keys(p) k where not(k=any(case action
   when 'list' then array['day','offset'] when 'get' then array['id'] when 'publish' then array['id','title','language','description','code','rights']
   when 'edit' then array['id','title','language','description','code','rights','revision'] when 'delete' then array['id','revision']
   when 'feature' then array['id','day','revision','feature_version','reviewed'] when 'moderate' then array['id','revision','removed','reason']
   when 'report' then array['id','reason'] when 'reports' then array[]::text[] when 'resolve' then array['report'] else array[]::text[] end))) then raise exception 'CODE_DENIED';end if;
 if p ? 'id' and p->>'id' is not null then
  if p->>'id' !~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$' then raise exception 'CODE_INVALID';end if;pid:=(p->>'id')::uuid;
 end if;
 if action='feature' and not (p ? 'day') then raise exception 'CODE_INVALID';end if;
 if action in ('list','feature') then
  if p ? 'day' and (p->>'day' is null or p->>'day' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') then raise exception 'CODE_INVALID';end if;
  selected_day:=coalesce((p->>'day')::date,today);if selected_day>today or selected_day<date '2000-01-01' then raise exception 'CODE_INVALID';end if;
 end if;
 if action='list' then
  page_offset:=coalesce((p->>'offset')::integer,0);if page_offset<0 or page_offset>10000 then raise exception 'CODE_INVALID';end if;
  select jsonb_build_object('day',selected_day,'today',today,'timezone','UTC','moderator',mod,'can_publish',bs_private.can_publish(),
   'open_reports',case when mod then (select count(*) from bs_private.code_showcase_reports r where not r.resolved) else null end,
   'feature_version',case when mod then coalesce((select f.version from bs_private.code_showcase_features f where f.day=selected_day),0) else null end,
   'featured',(select bs_private.code_showcase_json(f.post) from bs_private.code_showcase_features f join bs_private.code_showcase_entries e on e.id=f.post
    where f.day=selected_day and f.post_revision=e.revision and not e.deleted and not e.removed),
   'entries',coalesce((select jsonb_agg(bs_private.code_showcase_json(x.id) order by x.created desc,x.id desc) from (
    select e.id,e.created from bs_private.code_showcase_entries e where e.day=selected_day and not e.deleted and bs_private.code_showcase_visible(e.id)
    order by e.created desc,e.id desc limit 30 offset page_offset)x),'[]'),
   'more',exists(select from bs_private.code_showcase_entries e where e.day=selected_day and not e.deleted and bs_private.code_showcase_visible(e.id) order by e.created desc,e.id desc limit 1 offset page_offset+30)) into result;
  return result;
 elsif action='get' then
  result:=bs_private.code_showcase_json(pid);if result is null then raise exception 'CODE_DENIED';end if;return result;
 elsif action='reports' and mod then
  return coalesce((select jsonb_agg(x order by x.created) from (
   select r.id,r.post,r.reason,r.created,e.title,e.day,e.removed,e.deleted from bs_private.code_showcase_reports r join bs_private.code_showcase_entries e on e.id=r.post
   where not r.resolved order by r.created limit 50)x),'[]');
 elsif action='resolve' and mod then
  report_id:=(p->>'report')::uuid;
  update bs_private.code_showcase_reports set resolved=true where id=report_id and not resolved returning id into report_id;
  if report_id is not null then perform bs_private.audit_event('code report resolved',report_id::text,'{}');end if;return 'true';
 end if;
 if action in ('publish','edit') then
  if not bs_private.can_publish() then raise exception 'CODE_DENIED';end if;
  if p->'rights' is distinct from 'true'::jsonb or length(btrim(p->>'title',E' \t\r\n')) not between 1 and 100 or p->>'title' is null
   or p->>'language' is null or p->>'language' not in ('Python','JavaScript','TypeScript','HTML','CSS','SQL','Java','C','C++','C#','Go','Rust','PHP','Ruby','Bash','Kotlin','Swift','Other')
   or p->>'description' is null or length(p->>'description')>400 or length(btrim(p->>'code',E' \t\r\n')) not between 1 and 12000 or octet_length(p->>'code')>48000 or p->>'code' is null then raise exception 'CODE_INVALID';end if;
  if not bs_private.code_showcase_safe(concat_ws(E'\n',p->>'title',p->>'description',p->>'code')) then raise exception 'CODE_SECRET';end if;
 end if;
 if action='publish' then
  if pid is null then raise exception 'CODE_INVALID';end if;
  perform pg_advisory_xact_lock(hashtextextended('code-showcase-day:'||today,0));
  if not bs_private.can_publish() then raise exception 'CODE_DENIED';end if;
  select e.* into item from bs_private.code_showcase_entries e where e.id=pid;
  if found then
   if item.author<>me or item.deleted or item.removed or item.title is distinct from btrim(p->>'title',E' \t\r\n') or item.language is distinct from p->>'language'
    or item.description is distinct from p->>'description' or item.code is distinct from p->>'code' then raise exception 'CODE_CONFLICT';end if;
   return jsonb_build_object('id',pid,'day',item.day,'revision',item.revision,'duplicate',true);
  end if;
  perform bs_private.rate_limit('code showcase publish','5 seconds');
  if (select count(*) from bs_private.code_showcase_entries e where e.author=me and e.day=today)>=10 then raise exception 'CODE_LIMIT';end if;
  insert into bs_private.code_showcase_entries(id,author,title,language,description,code) values(pid,me,btrim(p->>'title',E' \t\r\n'),p->>'language',p->>'description',p->>'code') returning * into item;
  perform bs_private.audit_event('code submission',pid::text,jsonb_build_object('day',item.day,'revision',1));
  return jsonb_build_object('id',pid,'day',item.day,'revision',1);
 end if;
 -- Day first, then entry/feature rows: every content/selection write shares this order.
 if action<>'feature' then
  select e.day into selected_day from bs_private.code_showcase_entries e where e.id=pid;
  if selected_day is null then raise exception 'CODE_DENIED';end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended('code-showcase-day:'||selected_day,0));
 if action='feature' then
  if not public.bs_is_admin() or p->'reviewed' is distinct from 'true'::jsonb or p->>'feature_version' is null then raise exception 'CODE_DENIED';end if;
  if pid is not null then
   select e.* into item from bs_private.code_showcase_entries e join public.bs_members m on m.id=e.author where e.id=pid and not m.suspended for update of e;
   if not found or item.deleted or item.removed or item.day<>selected_day or item.revision is distinct from (p->>'revision')::bigint then raise exception 'CODE_STALE';end if;
  end if;
  select f.* into feature from bs_private.code_showcase_features f where f.day=selected_day for update;
  if coalesce(feature.version,0) is distinct from (p->>'feature_version')::bigint then raise exception 'CODE_STALE';end if;
  insert into bs_private.code_showcase_features(day,post,post_revision,version,selected_by) values(selected_day,pid,case when pid is null then null else item.revision end,1,me)
   on conflict(day) do update set post=excluded.post,post_revision=excluded.post_revision,version=bs_private.code_showcase_features.version+1,selected_by=me,changed=now();
  perform bs_private.audit_event('code day selected',selected_day::text,jsonb_build_object('post',pid,'revision',item.revision));return 'true';
 end if;
 if not coalesce(bs_private.code_showcase_visible(pid),false) then raise exception 'CODE_DENIED';end if;
 select e.* into item from bs_private.code_showcase_entries e where e.id=pid for update;
 if action='report' and not item.deleted and not item.removed then
  if length(trim(p->>'reason')) not between 3 and 500 or p->>'reason' is null then raise exception 'CODE_INVALID';end if;
  if exists(select from bs_private.code_showcase_reports r where r.post=pid and r.reporter=me) then return 'true';end if;
  perform bs_private.rate_limit('code showcase report','10 seconds');
  if (select count(*) from bs_private.code_showcase_reports r where r.reporter=me and r.created>now()-interval '1 day')>=10 then raise exception 'CODE_LIMIT';end if;
  insert into bs_private.code_showcase_reports(post,reporter,reason) values(pid,me,trim(p->>'reason')) returning id into report_id;
  perform bs_private.audit_event('code report submitted',report_id::text,jsonb_build_object('post',pid));
  return 'true';
 end if;
 if item.deleted or item.revision is distinct from (p->>'revision')::bigint then raise exception 'CODE_STALE';end if;
 if action='edit' and item.author=me and not item.removed and bs_private.can_publish() then
  perform bs_private.rate_limit('code showcase edit','3 seconds');
  update bs_private.code_showcase_entries set title=btrim(p->>'title',E' \t\r\n'),language=p->>'language',description=p->>'description',code=p->>'code',revision=revision+1,updated=now() where id=pid;
 elsif action='delete' and item.author=me then
  update bs_private.code_showcase_entries set code=null,title='Deleted submission',description='',deleted=true,revision=revision+1,updated=now() where id=pid;
 elsif action='moderate' and public.bs_is_admin() then
  if jsonb_typeof(p->'removed') is distinct from 'boolean' or length(trim(p->>'reason')) not between 8 and 500 or p->>'reason' is null then raise exception 'CODE_INVALID';end if;
  update bs_private.code_showcase_entries set removed=(p->>'removed')::boolean,revision=revision+1,updated=now() where id=pid;
 else raise exception 'CODE_DENIED';end if;
 perform bs_private.audit_event('code '||action,pid::text,jsonb_build_object('revision',item.revision+1,'reason',case when action='moderate' then p->>'reason' else null end));
 return jsonb_build_object('id',pid,'day',item.day,'revision',item.revision+1);
end $$;
revoke all on function public.bs_code_showcase(text,jsonb) from public,anon,service_role;
grant execute on function public.bs_code_showcase(text,jsonb) to authenticated;
