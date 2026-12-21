-- Team display labels do not grant editor authority.
alter table bs_private.team add column code_admin boolean not null default false;
create function bs_private.clear_code_admin() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.status<>'Joined' then new.code_admin:=false; end if;
 return new;
end $$;
create trigger clear_code_admin before insert or update on bs_private.team
 for each row execute function bs_private.clear_code_admin();
revoke all on function bs_private.clear_code_admin() from public,anon,authenticated;

create table bs_private.project_code_versions(
 project uuid not null references bs_private.projects on delete cascade,
 revision integer not null check(revision>0),
 body text not null check(octet_length(body)<=65536),
 author uuid references public.bs_members on delete set null,
 created timestamptz not null default now(),
 primary key(project,revision)
);
alter table bs_private.project_code_versions enable row level security;
revoke all on bs_private.project_code_versions from public,anon,authenticated;
create trigger shared_code_revision after insert on bs_private.project_code_versions
 for each row execute function bs_private.touch_workspace();

create function public.bs_project_code(action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); pid uuid:=(p->>'project')::uuid;
 pr bs_private.projects; current_revision integer; chosen integer;
 latest bs_private.project_code_versions;
 is_lead boolean; can_edit boolean; target uuid:=(p->>'member')::uuid;
begin
 perform bs_private.require_feature('workspaces');perform bs_private.require_feature('project');
 select r.* into pr from bs_private.projects r join public.bs_members lead on lead.id=r.lead and not lead.suspended where r.id=pid for update of r;
 if not found or pr.phase in ('Review','Declined') or not bs_private.builder_ok(me) or not bs_private.team_clear(pid,me)
  or not exists(select from bs_private.team where project=pid and member=me and status='Joined')
 then raise exception 'Shared code unavailable'; end if;
 is_lead:=pr.lead=me;
 can_edit:=pr.phase<>'Archived' and (is_lead or exists(select from bs_private.team where project=pid and member=me and status='Joined' and code_admin));
 select coalesce(max(revision),0) into current_revision from bs_private.project_code_versions where project=pid;
 if action='get' then
  chosen:=coalesce((p->>'revision')::integer,current_revision);
  select * into latest from bs_private.project_code_versions where project=pid and revision=chosen;
  if chosen<>0 and not found then raise exception 'Revision unavailable'; end if;
  return jsonb_build_object('filename','main.py','revision',coalesce(latest.revision,0),'current_revision',current_revision,
   'body',coalesce(latest.body,''),'author',latest.author,'created',latest.created,
   'can_edit',can_edit,'can_manage',is_lead and pr.phase<>'Archived',
   'history',coalesce((select jsonb_agg(x order by x.revision desc) from (
    select v.revision,v.author,v.created,
      case when m.discoverable or m.id=me then m.username else 'Team member' end as author_name
    from bs_private.project_code_versions v left join public.bs_members m on m.id=v.author
    where v.project=pid order by v.revision desc limit 50)x),'[]'),
   'editors',case when is_lead then coalesce((select jsonb_agg(jsonb_build_object('member',t.member,'code_admin',t.code_admin,
     'name',case when m.discoverable or m.id=me then m.username else 'Team member' end))
    from bs_private.team t join public.bs_members m on m.id=t.member
    where t.project=pid and t.status='Joined' and t.member<>pr.lead and bs_private.allowed(t.member)),'[]') end);
 elsif action='editor' and is_lead and pr.phase<>'Archived' then
  if target is null or target=me or jsonb_typeof(p->'enabled') is distinct from 'boolean' then raise exception 'Choose a joined member and permission'; end if;
  update bs_private.team set code_admin=(p->>'enabled')::boolean
   where project=pid and member=target and status='Joined' and bs_private.builder_ok(member);
  if not found then raise exception 'Joined member unavailable'; end if;
  perform bs_private.audit_event('project code editor',pid::text,jsonb_build_object('member',target,'enabled',p->'enabled'));
  return 'true';
 elsif action='save' and can_edit then
  if p->>'expected_revision' is null or (p->>'expected_revision')::integer<>current_revision then
   raise exception 'This file changed. Your draft was not saved. Load the latest revision before trying again.';
  end if;
  if jsonb_typeof(p->'body') is distinct from 'string' or octet_length(p->>'body')>65536 then raise exception 'Use UTF-8 text up to 64 KiB'; end if;
  if current_revision>=500 then raise exception 'Revision limit reached'; end if;
  perform bs_private.rate_limit('project code save','3 seconds');
  insert into bs_private.project_code_versions(project,revision,body,author)
   values(pid,current_revision+1,p->>'body',me);
  perform bs_private.audit_event('project code save',pid::text,jsonb_build_object('revision',current_revision+1));
  return jsonb_build_object('revision',current_revision+1);
 else raise exception 'Shared code is read-only or the action is unavailable'; end if;
end $$;
revoke all on function public.bs_project_code(text,jsonb) from public,anon;
grant execute on function public.bs_project_code(text,jsonb) to authenticated;
