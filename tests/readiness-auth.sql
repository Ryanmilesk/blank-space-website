-- Isolated local fixture schema only; never apply this file to production.
create schema readiness_fixture;
create table readiness_fixture.users(id uuid primary key,email_confirmed_at timestamptz);
create table readiness_fixture.members(id uuid primary key,username text,display_name text,bio text default '',discoverable boolean default true,suspended boolean default false);
create table readiness_fixture.admins(id uuid primary key,is_leader boolean);
create table readiness_fixture.features(kind text primary key constraint bs_features_kind_check check(kind in ('chat','project')),enabled boolean,reason text);
create table readiness_fixture.age_band(id uuid primary key,band text);
create table readiness_fixture.voice_restrictions(member uuid,until_at timestamptz);
create table readiness_fixture.cases(member uuid,kind text,closed boolean,until_at timestamptz);
create table readiness_fixture.blocks(owner uuid,target uuid,primary key(owner,target));
create table readiness_fixture.cooldowns(actor uuid,channel text,touched timestamptz,primary key(actor,channel));
create table readiness_fixture.preferences(id uuid primary key,alerts boolean);
create table readiness_fixture.audit(actor uuid,action text,target text,details jsonb);
create function readiness_fixture.uid() returns uuid language sql stable as $$select nullif(current_setting('readiness.uid',true),'')::uuid$$;
create function readiness_fixture.audit_event(op text,subject text,payload jsonb) returns void language sql as $$insert into readiness_fixture.audit values(readiness_fixture.uid(),op,subject,payload)$$;
grant usage on schema readiness_fixture to authenticated,anon;
create function readiness_fixture.verified() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from readiness_fixture.users where id=readiness_fixture.uid() and email_confirmed_at is not null)
$$;
create function readiness_fixture.active_member() returns boolean language sql stable security definer set search_path='' as $$
 select readiness_fixture.verified() and exists(select from readiness_fixture.members where id=readiness_fixture.uid() and not suspended)
$$;
create function readiness_fixture.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select readiness_fixture.active_member() and exists(select from readiness_fixture.admins where id=readiness_fixture.uid())
$$;
CREATE OR REPLACE FUNCTION readiness_fixture.enabled(feature text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select from readiness_fixture.features where kind=feature and enabled)
$function$
;
CREATE OR REPLACE FUNCTION readiness_fixture.require_feature(feature text)
 RETURNS void
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
 if not readiness_fixture.enabled(feature) then raise exception 'Feature unavailable'; end if;
end $function$
;
CREATE OR REPLACE FUNCTION readiness_fixture.rate_limit(channel_name text, wait_time interval)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 insert into readiness_fixture.cooldowns(actor,channel,touched) values(readiness_fixture.uid(),channel_name,clock_timestamp())
 on conflict(actor,channel) do update set touched=excluded.touched
 where readiness_fixture.cooldowns.touched<=excluded.touched-wait_time;
 if not found then raise exception 'Please wait before submitting again.'; end if;
end $function$
;
CREATE OR REPLACE FUNCTION readiness_fixture.is_leader()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select readiness_fixture.is_admin() and exists(select from readiness_fixture.admins where id=readiness_fixture.uid() and is_leader)
$function$
;
CREATE OR REPLACE FUNCTION readiness_fixture.allowed(other uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select not exists(select from readiness_fixture.blocks where (owner=readiness_fixture.uid() and target=other) or (owner=other and target=readiness_fixture.uid()))
$function$
;
CREATE OR REPLACE FUNCTION readiness_fixture.voice_eligible(who uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select exists(
  select from readiness_fixture.members m join readiness_fixture.users u on u.id=m.id
  join readiness_fixture.age_band b on b.id=m.id and b.band='adult'
  where m.id=who and not m.suspended and u.email_confirmed_at is not null
  and not exists(select from readiness_fixture.voice_restrictions r where r.member=m.id and r.until_at>now())
  and not exists(select from readiness_fixture.cases c where c.member=m.id and c.kind='mute' and not c.closed and c.until_at>now())
 )
$function$
;
create function readiness_fixture.activity_eligible(who uuid, adult boolean) returns boolean
language sql stable set search_path='' as $$
 select exists(
   select from readiness_fixture.members m join readiness_fixture.users u on u.id=m.id
   where m.id=who and not m.suspended and u.email_confirmed_at is not null and (not adult or readiness_fixture.voice_eligible(who))
   and not exists(select from readiness_fixture.cases c where c.member=who and c.kind='mute' and not c.closed and c.until_at>now())
 );
$$;
CREATE OR REPLACE FUNCTION readiness_fixture.builder_ok(who uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select readiness_fixture.activity_eligible(who,false) and exists(select from readiness_fixture.age_band where id=who and band='adult')
$function$
;
