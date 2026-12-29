-- Forward-only repair: preserve the deployed function, guards, grants and report
-- changes from 007. Qualify columns that collide with PL/pgSQL action/patch names.
do $repair$
declare
 definition text:=pg_get_functiondef('public.bs_control(text,jsonb)'::regprocedure);
 history_query text:='select version,created,patch,before_value,after_value from bs_private.control_versions order by version desc limit 20';
 audit_query text:='select id,action,target,occurred_at from bs_private.audit where action like ''control.%'' order by id desc limit 30';
begin
 if position(history_query in definition)=0 or position(audit_query in definition)=0 then
  raise exception 'Control Center query definition changed; inspect before applying repair';
 end if;
 definition:=replace(definition,history_query,
  'select v.version,v.created,v.patch,v.before_value,v.after_value from bs_private.control_versions v order by v.version desc limit 20');
 definition:=replace(definition,audit_query,
  'select a.id,a.action,a.target,a.occurred_at from bs_private.audit a where a.action like ''control.%'' order by a.id desc limit 30');
 execute definition;
end $repair$;
