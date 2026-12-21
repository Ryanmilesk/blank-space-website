create table bs_private.project_messages(
 id bigint generated always as identity primary key,
 project uuid not null references bs_private.projects on delete cascade,
 author uuid not null references public.bs_members on delete cascade,
 nonce uuid not null,
 body text not null check(length(trim(body)) between 1 and 1200),
 stamp timestamptz not null default now(),
 unique(project,author,nonce)
);
create index project_message_history on bs_private.project_messages(project,id desc);
create table bs_private.project_chat_reads(
 project uuid, member uuid, last_read bigint not null default 0,
 primary key(project,member),
 foreign key(project,member) references bs_private.team(project,member) on delete cascade
);
alter table bs_private.project_messages enable row level security;
alter table bs_private.project_chat_reads enable row level security;
revoke all on bs_private.project_messages,bs_private.project_chat_reads from public,anon,authenticated;

create function public.bs_project_chat(action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); pid uuid:=(p->>'project')::uuid; phase text; ident bigint; previous bs_private.project_messages; text_body text:=trim(p->>'body'); cursor_id bigint:=(p->>'cursor')::bigint;
begin
 perform bs_private.require_feature('workspaces');perform bs_private.require_feature('project');perform bs_private.require_feature('chat');
 select r.phase into phase from bs_private.projects r join public.bs_members m on m.id=r.lead and not m.suspended where r.id=pid for update of r;
 if not found or not bs_private.builder_ok(me) or phase in ('Review','Declined') or not bs_private.team_clear(pid,me)
  or not exists(select from bs_private.team where project=pid and member=me and status='Joined')
 then raise exception 'Project chat unavailable'; end if;
 if action='list' then
  return jsonb_build_object('messages',coalesce((select jsonb_agg(x order by x.id) from (
   select c.id::text as id,c.author,c.body,c.stamp,case when m.discoverable or m.id=me then m.display_name else 'Team member' end as name
   from bs_private.project_messages c join public.bs_members m on m.id=c.author
   where c.project=pid and bs_private.allowed(c.author) and not m.suspended
    and (p->>'before' is null or c.id<(p->>'before')::bigint)
   order by c.id desc limit 60
  )x),'[]'),'readonly',phase='Archived');
 elsif action='seen' then
  if not exists(select from bs_private.project_messages where project=pid and id=cursor_id) then raise exception 'Message unavailable'; end if;
  insert into bs_private.project_chat_reads values(pid,me,cursor_id)
   on conflict(project,member) do update set last_read=excluded.last_read where bs_private.project_chat_reads.last_read<excluded.last_read;
  return 'true';
 elsif action='send' and phase<>'Archived' then
  if text_body is null or length(text_body) not between 1 and 1200 or p->>'nonce' is null then raise exception 'Enter up to 1200 characters'; end if;
  select * into previous from bs_private.project_messages where project=pid and author=me and nonce=(p->>'nonce')::uuid;
  if found then
   if previous.body<>text_body then raise exception 'Message retry differs'; end if;
   return to_jsonb(previous.id::text);
  end if;
  perform bs_private.rate_limit('project chat','2 seconds');
  if (select count(*) from bs_private.project_messages where project=pid)>=10000 then raise exception 'Project chat limit reached'; end if;
  insert into bs_private.project_messages(project,author,nonce,body) values(pid,me,(p->>'nonce')::uuid,text_body) returning id into ident;
  return to_jsonb(ident::text);
 else raise exception 'Action unavailable'; end if;
end $$;
revoke all on function public.bs_project_chat(text,jsonb) from public,anon;
grant execute on function public.bs_project_chat(text,jsonb) to authenticated;

create or replace function public.bs_my_projects() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'unread',
  bs_private.enabled('chat') and exists(
   select from bs_private.project_messages c join public.bs_members sender on sender.id=c.author
   where c.project=p.id and c.author<>auth.uid() and not sender.suspended and bs_private.allowed(c.author)
   and c.id>coalesce((select last_read from bs_private.project_chat_reads where project=p.id and member=auth.uid()),0)
  )) order by p.name),'[]')
 from bs_private.projects p join bs_private.team t on t.project=p.id
 join public.bs_members m on m.id=p.lead
 where t.member=auth.uid() and t.status='Joined' and bs_private.builder_ok(auth.uid())
 and bs_private.enabled('workspaces') and bs_private.enabled('project')
 and p.phase not in ('Review','Declined') and not m.suspended and bs_private.team_clear(p.id,auth.uid())
$$;
