begin;
create schema bs_private;
revoke all on schema bs_private from public, anon, authenticated;
grant usage on schema bs_private to authenticated;

create table bs_private.admins (
  id uuid primary key references auth.users on delete cascade
);
create table bs_private.cooldowns (
  actor uuid references auth.users on delete cascade,
  channel text,
  touched timestamptz not null,
  primary key(actor, channel)
);
create table public.bs_members (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (length(display_name)<=60),
  bio text not null check (length(bio)<=280),
  interests text not null check (length(interests)<=160),
  avatar text not null check (avatar ~ '^[a-z0-9-]{1,24}$'),
  cover text not null check (cover in ('midnight','slate','dusk','graphite')),
  spaces text[] not null check (cardinality(spaces) between 1 and 8 and array_position(spaces,null) is null and spaces <@ array['Code Space','Game Development','Gaming','Anime','Animation & CGI','Artificial Intelligence','Robotics','Creative']),
  primary_space text not null check (primary_space=any(spaces)),
  discoverable boolean not null default false,
  suspended boolean not null default false
);
create table public.bs_posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null default auth.uid() references public.bs_members on delete cascade,
  kind text not null check (kind in ('chat','project','event','announcement')),
  body text not null check (length(trim(body)) between 1 and 1200),
  title text not null default '' check (length(title)<=100 and (kind='chat' or length(trim(title))>0)),
  starts_at timestamptz check ((kind='event')=(starts_at is not null)),
  created_at timestamptz not null default now(),
  removed boolean not null default false
);
create index bs_posts_feed on public.bs_posts(kind,created_at desc);
create table public.bs_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null default auth.uid() references auth.users on delete cascade,
  post_id uuid references public.bs_posts on delete cascade,
  member_id uuid references public.bs_members on delete cascade,
  reason text not null check (length(trim(reason)) between 3 and 500),
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id,member_id)=1),
  unique (reporter,post_id), unique (reporter,member_id)
);
create function bs_private.verified() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auth.users where id=auth.uid() and email_confirmed_at is not null)
$$;
create function bs_private.active_member() returns boolean language sql stable security definer set search_path='' as $$
 select bs_private.verified() and exists(select from public.bs_members where id=auth.uid() and not suspended)
$$;
create function public.bs_is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select bs_private.active_member() and exists(select from bs_private.admins where id=auth.uid())
$$;
create function bs_private.throttle() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into bs_private.cooldowns(actor,channel,touched) values(auth.uid(),tg_table_name,clock_timestamp())
 on conflict(actor,channel) do update set touched=excluded.touched
 where bs_private.cooldowns.touched <= excluded.touched - tg_argv[0]::interval;
 if not found then raise exception 'Please wait before submitting again.'; end if;
 return new;
end $$;
create trigger bs_post_rate before insert on public.bs_posts for each row execute function bs_private.throttle('12 seconds');
create trigger bs_report_rate before insert on public.bs_reports for each row execute function bs_private.throttle('30 seconds');

create function public.bs_save_profile(handle text, nickname text, about text, topics text, icon text, banner text, joined text[], favourite text, visible boolean, accepted boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not bs_private.verified() or accepted is not true then raise exception 'Confirm your email and community eligibility first.'; end if;
 insert into public.bs_members(id,username,display_name,bio,interests,avatar,cover,spaces,primary_space,discoverable)
 values(auth.uid(),lower(trim(handle)),trim(nickname),trim(about),trim(topics),icon,banner,joined,favourite,visible)
 on conflict(id) do update set username=excluded.username,display_name=excluded.display_name,bio=excluded.bio,
 interests=excluded.interests,avatar=excluded.avatar,cover=excluded.cover,spaces=excluded.spaces,
 primary_space=excluded.primary_space,discoverable=excluded.discoverable where not bs_members.suspended;
 if not found then raise exception 'Your membership is suspended.'; end if;
end $$;

alter table public.bs_members enable row level security;
alter table public.bs_posts enable row level security;
alter table public.bs_reports enable row level security;
revoke all on public.bs_members,public.bs_posts,public.bs_reports from public,anon,authenticated;
grant select on public.bs_members,public.bs_posts,public.bs_reports to authenticated;
grant update(suspended) on public.bs_members to authenticated;
grant insert(kind,body,title,starts_at),update(removed) on public.bs_posts to authenticated;
grant insert(post_id,member_id,reason),update(resolved) on public.bs_reports to authenticated;
create policy member_read on public.bs_members for select to authenticated using (
 id=auth.uid() or public.bs_is_admin() or (discoverable and not suspended and bs_private.active_member())
);
create policy member_moderate on public.bs_members for update to authenticated using(public.bs_is_admin() and id<>auth.uid()) with check(public.bs_is_admin() and id<>auth.uid());
create policy post_read on public.bs_posts for select to authenticated using(public.bs_is_admin() or (bs_private.active_member() and not removed));
create policy post_publish on public.bs_posts for insert to authenticated with check (
 author=auth.uid() and bs_private.active_member() and (kind in ('chat','project') or public.bs_is_admin())
);
create policy post_moderate on public.bs_posts for update to authenticated using(public.bs_is_admin()) with check(public.bs_is_admin());
create policy report_read on public.bs_reports for select to authenticated using(public.bs_is_admin());
create policy report_file on public.bs_reports for insert to authenticated with check (
 reporter=auth.uid() and bs_private.active_member() and
 (exists(select from public.bs_posts where id=post_id) or exists(select from public.bs_members where id=member_id))
);
create policy report_review on public.bs_reports for update to authenticated using(public.bs_is_admin()) with check(public.bs_is_admin());
revoke all on all functions in schema bs_private from public,anon,authenticated;
grant execute on function bs_private.verified(),bs_private.active_member() to authenticated;
revoke all on function public.bs_is_admin(),public.bs_save_profile(text,text,text,text,text,text,text[],text,boolean,boolean) from public,anon;
grant execute on function public.bs_is_admin(),public.bs_save_profile(text,text,text,text,text,text,text[],text,boolean,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
