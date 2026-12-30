-- Guidance is not a write grant. All identity/age/member/scope checks remain.
create or replace function bs_private.chat_ai_writer(who uuid,c text,pid uuid) returns boolean language sql stable set search_path='' as $$
 select coalesce(bs_private.chat_ai_scope(c,pid),false) and bs_private.enabled('chat')
 and who='24388da0-736c-4bbd-887c-d19c1ddace07' and bs_private.ask_talia_adult(who)
 and bs_private.activity_eligible(who,false) and exists(select from bs_private.admins a where a.id=who and a.is_leader)
 and (c='general' or bs_private.enabled('project') and bs_private.enabled('workspaces') and bs_private.stormbound_requester(pid,who))
$$;
revoke all on function bs_private.chat_ai_writer(uuid,text,uuid) from public,anon,authenticated,service_role;

-- Preserve the original list/claim contract, server queue, receipts and preferences.
do $backup$
declare src text:=pg_get_functiondef('public.bs_quick_approvals(text,jsonb)'::regprocedure);
begin
 if to_regprocedure('bs_private.quick_approvals_v1(text,jsonb)') is not null then raise exception 'QA migration already installed';end if;
 execute replace(src,'public.bs_quick_approvals(','bs_private.quick_approvals_v1(');
end $backup$;
revoke all on function bs_private.quick_approvals_v1(text,jsonb) from public,anon,authenticated,service_role;

-- Only called after the authoritative founder queue authorizes this exact item.
create function bs_private.quick_approval_detail(item jsonb) returns jsonb language plpgsql set search_path='' as $$
declare pid uuid;subject_id uuid;scope_data jsonb;subject_data jsonb:='null';snapshot jsonb;approve_label text;decline_label text;scope_owner uuid;
begin
 if item->>'type' not in ('Project proposal','Project launch','Team application','Team invitation','Task verification') then return jsonb_build_object('mode','exact','item',item);end if;
 pid:=split_part(item->>'href','/',2)::uuid;
 select jsonb_build_object('id',r.id,'name',r.name,'summary',r.summary,'department',r.department,'needs',r.needs,'commitment',r.commitment,'recruitment',r.recruitment,'phase',r.phase) ,r.lead
 into scope_data,scope_owner from bs_private.projects r where r.id=pid;
 if scope_data is null then raise exception 'QA_STALE';end if;
 if item->>'type'='Task verification' then
  subject_id:=split_part(item->>'href','/',4)::uuid;
  select jsonb_build_object('id',w.id,'title',w.title,'body',w.body,'author',w.author,'assigned',w.assigned,'state',w.state,'reviewer',w.reviewer,'completed',w.completed)
   into subject_data from bs_private.work w where w.id=subject_id and w.project=pid and w.kind='Task';
  approve_label:='Verify contribution';decline_label:='Return to In progress';
 elsif item->>'type' in ('Team application','Team invitation') then
  subject_id:=case when item->>'type'='Team invitation' then auth.uid() else split_part(item->>'href','/',4)::uuid end;
  select jsonb_build_object('member',t.member,'status',t.status,'role',t.job) into subject_data from bs_private.team t where t.project=pid and t.member=subject_id;
  approve_label:=case when item->>'type'='Team invitation' then 'Accept invitation' else 'Accept applicant' end;
  decline_label:=case when item->>'type'='Team invitation' then 'Decline invitation' else 'Decline application' end;
 else
  approve_label:=case when item->>'type'='Project proposal' then 'Approve team formation' else 'Approve launch status' end;
  decline_label:=case when item->>'type'='Project proposal' then 'Decline proposal' else 'Return to Testing' end;
 end if;
 if subject_data is null then raise exception 'QA_STALE';end if;
 snapshot:=jsonb_build_object('item',item-'presented','scope',scope_data,'subject',subject_data,'owner',scope_owner);
 return jsonb_build_object('mode','quick','item',item,'scope',scope_data,'subject',subject_data,'fingerprint',encode(sha256(convert_to(snapshot::text,'UTF8')),'hex'),'approve_label',approve_label,'decline_label',decline_label);
end $$;
revoke all on function bs_private.quick_approval_detail(jsonb) from public,anon,authenticated,service_role;

create or replace function public.bs_quick_approvals(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare queue jsonb;item jsonb;detail jsonb;pid uuid;args jsonb;op text;answer jsonb;
begin
 if action in ('list','claim') then return bs_private.quick_approvals_v1(action,p);end if;
 if action is null or action not in ('review','decide') or jsonb_typeof(p) is distinct from 'object'
  or (p->>'key') is null or p->>'key' !~ '^[a-f0-9]{32}$'
  or exists(select from jsonb_object_keys(p) k where k not in ('key','decision','fingerprint'))
  or (action='review' and (p ? 'decision' or p ? 'fingerprint')) then raise exception 'QA_DENIED';end if;
 queue:=bs_private.quick_approval_queue(auth.uid());
 select x.value into item from jsonb_array_elements(queue->'items') x(value) where x.value->>'key'=p->>'key';
 if item is null then raise exception 'QA_STALE';end if;
 if action='review' then return bs_private.quick_approval_detail(item);end if;
 if p->>'decision' is null or p->>'decision' not in ('approve','decline') or p->>'fingerprint' is null or p->>'fingerprint' !~ '^[a-f0-9]{64}$' then raise exception 'QA_DENIED';end if;
 if item->>'type' not in ('Project proposal','Project launch','Team application','Team invitation','Task verification') then raise exception 'QA_EXACT_REVIEW_REQUIRED';end if;
 pid:=split_part(item->>'href','/',2)::uuid;
 -- Same lock order as bs_collab: project first, then task/member state. Re-read
 -- after locking; concurrent decisions or edits cannot apply a stale preview.
 perform 1 from bs_private.projects r where r.id=pid for update;
 queue:=bs_private.quick_approval_queue(auth.uid());item:=null;
 select x.value into item from jsonb_array_elements(queue->'items') x(value) where x.value->>'key'=p->>'key';
 if item is null then raise exception 'QA_STALE';end if;
 detail:=bs_private.quick_approval_detail(item);
 if detail->>'fingerprint' is distinct from p->>'fingerprint' then raise exception 'QA_STALE';end if;
 args:=jsonb_build_object('project',pid);
 case item->>'type'
 when 'Project proposal' then op:='phase';args:=args||jsonb_build_object('status',case when p->>'decision'='approve' then 'Team formation' else 'Declined' end);
 when 'Project launch' then op:='phase';args:=args||jsonb_build_object('status',case when p->>'decision'='approve' then 'Published' else 'Testing' end);
 when 'Team application' then op:=case when p->>'decision'='approve' then 'approve' else 'remove' end;args:=args||jsonb_build_object('member',detail->'subject'->>'member');
 when 'Team invitation' then op:=case when p->>'decision'='approve' then 'join' else 'leave' end;
 when 'Task verification' then op:=case when p->>'decision'='approve' then 'verify' else 'move' end;args:=args||jsonb_build_object('id',detail->'subject'->>'id');if op='move' then args:=args||jsonb_build_object('status','In progress');end if;
 else raise exception 'QA_EXACT_REVIEW_REQUIRED';end case;
 -- This is not a new grant: original authorization, transitions, membership,
 -- safety restrictions and audit remain in the original exact operation.
 answer:=public.bs_collab(op,args);
 perform bs_private.audit_event('quick approval decision',p->>'key',jsonb_build_object('type',item->>'type','decision',p->>'decision','project',pid));
 return jsonb_build_object('resolved',true,'key',p->>'key','decision',p->>'decision');
end $$;
revoke all on function public.bs_quick_approvals(text,jsonb) from public,anon,service_role;
grant execute on function public.bs_quick_approvals(text,jsonb) to authenticated;

-- Only correct the existing guidance instruction; no live-data catalogue or AI powers.
do $guide$
declare src text:=pg_get_functiondef('bs_private.ai_navigation(uuid,text,uuid)'::regprocedure);
 needle text:='Active scoped grant required; AI replies only there and never edits tasks/code.';
begin
 if position(needle in src)=0 then raise exception 'Guidance catalogue contract changed';end if;
 src:=replace(src,needle,'Active joined membership is enough for guidance; no code-admin grant is needed. AI replies only there. Actual code/task writes still need separate scoped human permissions and exact approval; code merges retain fresh MFA.');
 src:=replace(src,'navigation-v3-20261229','navigation-v4-guidance-20261230');execute src;
end $guide$;
