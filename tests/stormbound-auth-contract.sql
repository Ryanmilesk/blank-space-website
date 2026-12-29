CREATE OR REPLACE FUNCTION bs_private.team_clear(pid uuid, who uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select not exists(select from bs_private.team t join bs_private.blocks b
 on (b.owner=who and b.target=t.member or b.target=who and b.owner=t.member)
 where t.project=pid and t.status='Joined')
$function$;
CREATE OR REPLACE FUNCTION bs_private.builder_ok(who uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select bs_private.activity_eligible(who,false) and exists(select from bs_private.age_band where id=who and band='adult')
$function$;
CREATE OR REPLACE FUNCTION bs_private.allowed(other uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select not exists(select from bs_private.blocks where (owner=auth.uid() and target=other) or (owner=other and target=auth.uid()))
$function$;
