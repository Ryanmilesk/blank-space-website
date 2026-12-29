-- Keep string IDs/API pagination and every existing DM authorization check.
do $repair$
declare definition text:=pg_get_functiondef('public.bs_dm(text,jsonb)'::regprocedure);
begin
 if position('jsonb_agg(x order by x.id)' in definition)=0 or position('msg.id::text as id' in definition)=0 then
  raise exception 'DM history definition changed; inspect before applying numeric ordering';
 end if;
 execute replace(definition,'jsonb_agg(x order by x.id)','jsonb_agg(x order by x.id::bigint)');
end $repair$;
