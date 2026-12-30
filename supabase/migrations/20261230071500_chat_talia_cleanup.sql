-- Deletion must remain possible after the shared engine already expired a run.
do $cleanup$
declare src text:=pg_get_functiondef('public.bs_chat_talia(text,jsonb)'::regprocedure);
 needle text:='if item.state=''generating'' then perform bs_private.bs_ask_talia_gate_v2(''fail''';
begin
 if (length(src)-length(replace(src,needle,'')))/length(needle)<>1 then raise exception 'Chat deletion contract changed';end if;
 execute replace(src,needle,'if item.state=''generating'' and exists(select from bs_private.ask_talia_posts a where a.id=rid and a.author=me and a.state=''generating'') then perform bs_private.bs_ask_talia_gate_v2(''fail''');
end $cleanup$;
