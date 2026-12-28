-- Additive account/policy-specific PUBLIC AI consent. No chat/DM scope is granted.
create table bs_private.ask_talia_consents (
 member uuid not null references public.bs_members on delete cascade,
 scope text not null check(scope='public'), policy text not null,
 accepted_at timestamptz not null default now(), revoked_at timestamptz,
 primary key(member,scope,policy)
);
alter table bs_private.ask_talia_consents enable row level security;
revoke all on bs_private.ask_talia_consents from public,anon,authenticated,service_role;

create function public.bs_ask_talia_consent(action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();policy_version constant text:='ask-talia-public-v2';accepted boolean;
begin
 if me is null or action is null or action not in ('status','accept','revoke') then raise exception 'AI_DENIED';end if;
 -- Serialize consent changes against begin/attempt/complete, including revocation.
 perform pg_advisory_xact_lock(hashtextextended('ask-talia-consent:'||me::text,0));
 if action in ('status','accept') and not bs_private.ask_talia_adult(me) then raise exception 'AI_AGE_OR_ACCOUNT';end if;
 if action='accept' then
  if p->>'policy' is distinct from policy_version or p->>'scope' is distinct from 'public' then raise exception 'AI_CONSENT';end if;
  insert into bs_private.ask_talia_consents(member,scope,policy) values(me,'public',policy_version)
   on conflict(member,scope,policy) do update set accepted_at=now(),revoked_at=null;
 elsif action='revoke' then
  update bs_private.ask_talia_consents set revoked_at=now() where member=me and scope='public' and revoked_at is null;
 end if;
 select exists(select from bs_private.ask_talia_consents where member=me and scope='public' and policy=policy_version and revoked_at is null) into accepted;
 return jsonb_build_object('policy',policy_version,'scope','public','accepted',accepted);
end $$;
revoke all on function public.bs_ask_talia_consent(text,jsonb) from public,anon;
grant execute on function public.bs_ask_talia_consent(text,jsonb) to authenticated;

-- Keep the reviewed quota/moderation/free-pilot gate intact behind an additional
-- consent check. The implementation is private, not a callable bypass endpoint.
alter function public.bs_ask_talia_gate_v2(text,jsonb) set schema bs_private;
revoke all on function bs_private.bs_ask_talia_gate_v2(text,jsonb) from public,anon,authenticated,service_role;
create function public.bs_ask_talia_gate_v2(action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=(p->>'member')::uuid;
begin
 if action in ('begin','attempt','input','complete') then
  if me is null then raise exception 'AI_DENIED';end if;
  perform pg_advisory_xact_lock(hashtextextended('ask-talia-consent:'||me::text,0));
  if not exists(select from bs_private.ask_talia_consents where member=me and scope='public' and policy='ask-talia-public-v2' and revoked_at is null) then raise exception 'AI_CONSENT';end if;
 end if;
 return bs_private.bs_ask_talia_gate_v2(action,p);
end $$;
revoke all on function public.bs_ask_talia_gate_v2(text,jsonb) from public,anon,authenticated;
grant execute on function public.bs_ask_talia_gate_v2(text,jsonb) to service_role;
