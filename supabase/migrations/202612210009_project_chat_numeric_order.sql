-- Change only aggregation ordering; retain string IDs, cursor logic and permissions.
do $$
declare definition text:=pg_get_functiondef('public.bs_project_chat(text,jsonb)'::regprocedure);
begin
 if position('jsonb_agg(x order by x.id)' in definition)=0 then
  raise exception 'Expected project chat ordering not found; review before applying';
 end if;
 execute replace(definition,'jsonb_agg(x order by x.id)','jsonb_agg(x order by x.id::bigint)');
end $$;
