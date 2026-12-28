-- Founder-only pilot. Existing AI posts and all other member features unchanged.
alter table bs_private.ask_talia_config add column founder_only boolean not null default true;
create or replace function bs_private.ask_talia_adult(who uuid) returns boolean
language sql stable set search_path='' as $$
 select coalesce(bs_private.builder_ok(who),false)
   and exists(select from bs_private.age_band where id=who and band='adult')
   and exists(select from bs_private.ask_talia_config as cfg where cfg.id
      and (not cfg.founder_only or exists(select from bs_private.admins a where a.id=who and a.is_leader)))
$$;
revoke all on function bs_private.ask_talia_adult(uuid) from public,anon,authenticated;
-- Edge function remains off until Ryan enables the server switches.
update bs_private.ask_talia_config set enabled=true,moderation_ready=true,automatic_enabled=true where id and founder_only;
