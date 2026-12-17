begin;
create table bs_private.activity_games(
 game text primary key, title text not null, minimum int not null, maximum int not null,
 adult_only boolean not null default false, enabled boolean not null default false,
 check(minimum between 2 and maximum and maximum<=12)
);
insert into bs_private.activity_games values
 ('impostor','The Impostor',3,12,true,true),('truth','Truth or Dare',2,12,false,true),('emoji','Emoji Mystery',2,8,false,true),
 ('sketch','Sketch Battle',2,12,true,false),('translation','Lost in Translation',3,12,true,false),
 ('agent','Secret Agent',4,12,true,false),('colour','Colour Chaos',2,8,false,false),
 ('snake','Snake Arena',2,8,false,false),('turbo','Turbo Circuit',2,6,false,false),('knockout','Knockout',2,4,false,false);
create table bs_private.activity_prompts(
 id uuid primary key default gen_random_uuid(), game text not null references bs_private.activity_games,
 kind text not null check(length(kind) between 1 and 28), clue text not null check(length(clue) between 1 and 220),
 answers text[] not null default '{}', active boolean not null default true,
 check(cardinality(answers)<=8 and length(answers::text)<=450)
);
insert into bs_private.activity_prompts(game,kind,clue,answers) values
 ('impostor','Animals','Penguin','{}'),('impostor','Animals','Dolphin','{}'),('impostor','Technology','Headphones','{}'),
 ('impostor','Objects','Umbrella','{}'),('impostor','Food','Popcorn','{}'),('impostor','General','Volcano','{}'),
 ('truth','Funny','What imaginary job would you be surprisingly good at?','{}'),
 ('truth','Gaming','If you could add one harmless power to a game, what would it be?','{}'),
 ('truth','Friendship','What tiny gesture makes a team feel welcoming?','{}'),
 ('truth','Creative','Invent a weather forecast for a planet made of jelly.','{}'),
 ('truth','Creative','Describe a Mars cafe in three words.','{}'),
 ('truth','Imagination','Give an imaginary robot a name and one unusual hobby.','{}'),
 ('emoji','Everyday','☕ ⏸️',array['coffee break']),
 ('emoji','Places','🗼 🥐 🇫🇷',array['paris']),
 ('emoji','Everyday','🌧️ 🐱 🐶',array['raining cats and dogs','cats and dogs']),
 ('emoji','Gaming','🏁 🚗 🏎️',array['racing','racing game','car race']),
 ('emoji','Everyday','🍞 🧈',array['bread and butter']),
 ('emoji','General','🐝 🍯',array['honey bee','honeybee','bee']);
create table bs_private.activity_rooms(
 code text primary key default left(replace(gen_random_uuid()::text,'-',''),12),
 game text not null references bs_private.activity_games, host uuid not null references public.bs_members on delete cascade,
 voice uuid references bs_private.voice_room_drafts on delete cascade,
 visibility text not null default 'code' check(visibility in ('code','public','voice')),
 expires timestamptz not null default now()+interval '2 hours',
 stage text not null default 'lobby', round int not null default 0,
 rounds int not null default 3 check(rounds between 1 and 10),
 seconds int not null default 45 check(seconds between 20 and 120),
 capacity int not null check(capacity between 2 and 12), category text,
 impostors int not null default 1 check(impostors between 1 and 2),
 turn int not null default 1, deadline timestamptz, secret jsonb not null default '{}',
 board jsonb not null default '{}'
);
create index activity_rooms_voice on bs_private.activity_rooms(voice,expires);
create index activity_rooms_expiry on bs_private.activity_rooms(expires);
create table bs_private.activity_seats(
 code text references bs_private.activity_rooms on delete cascade, member uuid references public.bs_members on delete cascade,
 seat int not null check(seat between 1 and 12), touched timestamptz not null default now(),
 ready boolean not null default false, score int not null default 0, private jsonb not null default '{}',
 primary key(code,member), unique(code,seat)
);
create table bs_private.activity_reports(
 id uuid primary key default gen_random_uuid(), reporter uuid references public.bs_members on delete set null,
 code text not null, reason text not null check(length(reason) between 3 and 300),
 excerpt jsonb not null, created_at timestamptz not null default now(), resolved boolean not null default false
);
alter table bs_private.activity_games enable row level security;
alter table bs_private.activity_prompts enable row level security;
alter table bs_private.activity_rooms enable row level security;
alter table bs_private.activity_seats enable row level security;
alter table bs_private.activity_reports enable row level security;
revoke all on bs_private.activity_games,bs_private.activity_prompts,bs_private.activity_rooms,
 bs_private.activity_seats,bs_private.activity_reports from public,anon,authenticated;

create function bs_private.activity_eligible(who uuid, adult boolean) returns boolean
language sql stable set search_path='' as $$
 select exists(
   select from public.bs_members m join auth.users u on u.id=m.id
   where m.id=who and not m.suspended and u.email_confirmed_at is not null and (not adult or bs_private.voice_eligible(who))
   and not exists(select from bs_private.cases c where c.member=who and c.kind='mute' and not c.closed and c.until_at>now())
 );
$$;
create function bs_private.activity_allowed(room_code text, who uuid) returns boolean
language sql stable set search_path='' as $$
 select not exists(select from bs_private.activity_seats s join bs_private.blocks b
  on (b.owner=who and b.target=s.member) or (b.target=who and b.owner=s.member) where s.code=room_code);
$$;
create function bs_private.activity_plain(raw text) returns text
language sql immutable set search_path='' as $$
 select regexp_replace(lower(coalesce(raw,'')), '[^[:alnum:]]','','g');
$$;
create function bs_private.activity_next(r bs_private.activity_rooms) returns bs_private.activity_rooms
language plpgsql set search_path='' as $$
declare prompt bs_private.activity_prompts;
begin
 if r.round>=r.rounds then
   update bs_private.activity_rooms set stage='finished',deadline=null where code=r.code returning * into r;
   return r;
 end if;
 update bs_private.activity_seats set private='{}' where code=r.code;
 select * into prompt from bs_private.activity_prompts p where p.game=r.game and p.active
   and (r.category is null or p.kind=r.category) order by random() limit 1;
 if r.game in ('impostor','emoji') and prompt.id is null then raise exception 'No approved prompts in this category'; end if;
 r.round:=r.round+1;
 r.board:='{}';
 r.secret:=jsonb_build_object('prompt',prompt.clue,'answers',prompt.answers);
 r.turn:=(select min(seat) from bs_private.activity_seats where code=r.code);
 r.deadline:=now()+make_interval(secs=>r.seconds);
 if r.game='emoji' then
   r.stage:='guess'; r.board:=jsonb_build_object('prompt',prompt.clue,'category',prompt.kind);
 elsif r.game='truth' then
   r.stage:='choose';
   select seat into r.turn from bs_private.activity_seats where code=r.code order by seat
     offset (r.round-1)%(select count(*) from bs_private.activity_seats where code=r.code) limit 1;
 elsif r.game='impostor' then
   r.stage:='clue';
   if r.impostors=2 and (select count(*) from bs_private.activity_seats where code=r.code)<6 then
     raise exception 'Two impostors need at least six players';
   end if;
   update bs_private.activity_seats set private='{"impostor":true}' where code=r.code and seat in
     (select seat from bs_private.activity_seats where code=r.code order by random() limit r.impostors);
 else raise exception 'This activity is not ready';
 end if;
 update bs_private.activity_rooms set round=r.round,stage=r.stage,secret=r.secret,board=r.board,
   turn=r.turn,deadline=r.deadline where code=r.code returning * into r;
 return r;
end $$;
create function bs_private.activity_finish(r bs_private.activity_rooms) returns bs_private.activity_rooms
language plpgsql set search_path='' as $$
declare accused int;
begin
 if r.game='impostor' then
   select (private->>'vote')::int into accused from bs_private.activity_seats
    where code=r.code and private ? 'vote' group by private->>'vote' order by count(*) desc,(private->>'vote')::int limit 1;
   if accused is not null and (select count(*) from bs_private.activity_seats where code=r.code and (private->>'vote')::int=accused)>
      coalesce((select max(v.n) from (select count(*) n from bs_private.activity_seats where code=r.code and private ? 'vote'
      and (private->>'vote')::int<>accused group by private->>'vote') v),0) then
     update bs_private.activity_seats set score=score+case when coalesce((private->>'impostor')::boolean,false) then 0 else 1 end
      where code=r.code and exists(select from bs_private.activity_seats where code=r.code and seat=accused and private ? 'impostor');
   else accused:=null; end if;
   if accused is null or not exists(select from bs_private.activity_seats where code=r.code and seat=accused and private ? 'impostor') then
     update bs_private.activity_seats set score=score+1 where code=r.code and private ? 'impostor';
   end if;
   r.board:=r.board||jsonb_build_object('word',r.secret->>'prompt','accused',accused,'impostors',(
     select jsonb_agg(seat order by seat) from bs_private.activity_seats where code=r.code and private ? 'impostor'));
 elsif r.game='emoji' then
   r.board:=r.board||jsonb_build_object('answer',r.secret->'answers'->>0);
 end if;
 update bs_private.activity_rooms set board=r.board,stage=case when r.round>=r.rounds then 'finished' else 'reveal' end,deadline=null where code=r.code returning * into r;
 return r;
end $$;
revoke all on function bs_private.activity_eligible(uuid,boolean),bs_private.activity_allowed(text,uuid),
 bs_private.activity_plain(text),bs_private.activity_next(bs_private.activity_rooms),
 bs_private.activity_finish(bs_private.activity_rooms) from public,anon,authenticated;

create function public.bs_activity(action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); r bs_private.activity_rooms; g bs_private.activity_games; player bs_private.activity_seats;
 code_input text:=p->>'code'; voice_id uuid:=nullif(p->>'voice','')::uuid;
 answer_input text:=trim(p->>'value'); n int; winner int; prompt bs_private.activity_prompts; mine jsonb;
begin
 perform bs_private.require_feature('play');
 perform bs_private.require_feature('game_rooms');
 if not bs_private.can_publish() then raise exception 'Activities are unavailable for this account'; end if;
 if action='catalog' then
   return (select coalesce(jsonb_agg(to_jsonb(x) order by x.title),'[]')
     from bs_private.activity_games x where x.enabled and bs_private.activity_eligible(me,x.adult_only));
 end if;
 if action in ('discover','create') and voice_id is not null and
   (not bs_private.room_allowed(voice_id) or not exists(select from bs_private.room_presence
      where room=voice_id and member=me and expires>now())) then raise exception 'Join this voice room first'; end if;
 if action='discover' then
   return (select coalesce(jsonb_agg(x),'[]') from (
     select a.code,a.game,games.title,case when m.discoverable then m.display_name else 'Room host' end as host,count(s.member)::int as players,a.capacity
     from bs_private.activity_rooms a join bs_private.activity_games games on games.game=a.game
      join public.bs_members m on m.id=a.host join bs_private.activity_seats s on s.code=a.code and s.touched>now()-interval '90 seconds'
     where a.stage='lobby' and a.expires>now() and games.enabled and bs_private.activity_eligible(me,games.adult_only)
       and ((voice_id is not null and a.voice=voice_id) or (voice_id is null and a.visibility='public'))
       and bs_private.activity_eligible(a.host,games.adult_only) and bs_private.activity_allowed(a.code,me)
       and not exists(select from bs_private.activity_seats e where e.code=a.code and e.member=me)
     group by a.code,games.title,m.display_name,m.discoverable order by a.expires desc limit 12
   ) x);
 elsif action='create' then
   perform bs_private.rate_limit('activity_create','8 seconds');
   select * into g from bs_private.activity_games where game=p->>'game' and enabled;
   if not found or not bs_private.activity_eligible(me,g.adult_only) then raise exception 'Game unavailable'; end if;
   delete from bs_private.activity_rooms where code in (
     select code from bs_private.activity_rooms where expires<=now() order by expires limit 24 for update skip locked);
   if (select count(*) from bs_private.activity_rooms where host=me and expires>now() and stage<>'finished')>=4
     then raise exception 'Leave a previous activity before starting another'; end if;
   if voice_id is not null then
     perform pg_advisory_xact_lock(hashtext('bs.activity.voice:'||voice_id::text));
     update bs_private.activity_rooms a set expires=now()
       where a.voice=voice_id and a.expires>now() and not exists(select from bs_private.activity_seats s
         where s.code=a.code and s.touched>now()-interval '90 seconds');
     if exists(select from bs_private.activity_rooms where voice=voice_id and stage<>'finished' and expires>now())
       then raise exception 'This voice room already has an activity'; end if;
   end if;
   insert into bs_private.activity_rooms(game,host,voice,visibility,capacity)
   values(g.game,me,voice_id,case when voice_id is not null then 'voice'
     when not g.adult_only and p->>'visibility'='public' then 'public' else 'code' end,g.maximum) returning * into r;
   insert into bs_private.activity_seats(code,member,seat) values(r.code,me,1);
 else
   if coalesce(code_input,'') !~ '^[a-f0-9]{12}$' then raise exception 'Enter a valid activity code'; end if;
   select * into r from bs_private.activity_rooms where code=code_input and expires>now() for update;
   if not found then raise exception 'Activity unavailable or expired'; end if;
   select * into g from bs_private.activity_games where game=r.game;
 end if;
 if not g.enabled or not bs_private.activity_eligible(me,g.adult_only) or not bs_private.activity_allowed(r.code,me) then
   raise exception 'Activity unavailable or expired';
 end if;
 if r.stage='lobby' then
   delete from bs_private.activity_seats s where s.code=r.code and s.member<>me and
     (s.touched<=now()-interval '90 seconds' or not bs_private.activity_eligible(s.member,g.adult_only));
   if not exists(select from bs_private.activity_seats s where s.code=r.code and s.member=r.host) then
     update bs_private.activity_rooms set host=coalesce((select member from bs_private.activity_seats where code=r.code order by seat limit 1),me)
       where code=r.code returning * into r;
   end if;
 end if;
 select * into player from bs_private.activity_seats s where s.code=r.code and s.member=me;
 if action='join' and player.member is null then
   perform bs_private.rate_limit('activity_join','2 seconds');
   if r.stage<>'lobby' or (r.voice is not null and (not bs_private.room_allowed(r.voice) or not exists(
       select from bs_private.room_presence where room=r.voice and member=me and expires>now())))
       then raise exception 'Activity unavailable or already started'; end if;
   if (select count(*) from bs_private.activity_seats where code=r.code)>=r.capacity then raise exception 'This lobby is full'; end if;
   select i into n from generate_series(1,12) i
    where not exists(select from bs_private.activity_seats s where s.code=r.code and s.seat=i) order by i limit 1;
   insert into bs_private.activity_seats(code,member,seat) values(r.code,me,n) returning * into player;
 end if;
 if player.member is null then raise exception 'Activity unavailable or expired'; end if;
 if now()-player.touched>interval '20 seconds' then
   update bs_private.activity_seats set touched=now() where code=r.code and member=me;
 end if;
 if action='leave' then
   if r.stage in ('lobby','finished') then
     delete from bs_private.activity_seats where code=r.code and member=me;
     if not exists(select from bs_private.activity_seats where code=r.code) then
       update bs_private.activity_rooms set expires=now() where code=r.code;
     end if;
   else
     update bs_private.activity_rooms set stage='finished',deadline=null,board='{"ended":true}' where code=r.code;
     delete from bs_private.activity_seats where code=r.code and member=me;
   end if;
   return 'true';
 end if;
 if exists(select from bs_private.activity_seats a where a.code=r.code and
   (not bs_private.activity_eligible(a.member,g.adult_only) or not bs_private.activity_allowed(r.code,a.member))) then
   raise exception 'A participant is no longer eligible';
 end if;
 if action='report' then
   perform bs_private.rate_limit('activity_report','30 seconds');
   if length(coalesce(answer_input,'')) not between 3 and 300 then raise exception 'Enter a reason between 3 and 300 characters'; end if;
   insert into bs_private.activity_reports(reporter,code,reason,excerpt) values(me,r.code,answer_input,r.board);
   return 'true';
 end if;
 if r.deadline<=now() then
   if r.stage='clue' then
     update bs_private.activity_rooms set stage='vote',deadline=now()+make_interval(secs=>r.seconds) where code=r.code returning * into r;
   else r:=bs_private.activity_finish(r); end if;
   if action='play' then action:='state'; end if;
 end if;
 if action='ready' and r.stage='lobby' then
   update bs_private.activity_seats set ready=coalesce((p->>'ready')::boolean,false) where code=r.code and member=me;
 elsif action='settings' and r.stage='lobby' and r.host=me then
   n:=(p->>'capacity')::int;
   if n is null or n not between g.minimum and g.maximum or n<(select count(*) from bs_private.activity_seats where code=r.code)
     then raise exception 'Choose a valid capacity'; end if;
   if nullif(p->>'category','') is not null and not exists(select from bs_private.activity_prompts
      where game=r.game and kind=p->>'category' and active) then raise exception 'Choose an approved category'; end if;
   update bs_private.activity_rooms set capacity=n,rounds=(p->>'rounds')::int,seconds=(p->>'seconds')::int,
     category=nullif(p->>'category',''),impostors=coalesce((p->>'impostors')::int,1) where code=r.code returning * into r;
 elsif action='start' and r.stage='lobby' and r.host=me then
   if (select count(*) from bs_private.activity_seats where code=r.code)<g.minimum or
      exists(select from bs_private.activity_seats where code=r.code and not ready and member<>me)
      then raise exception 'Wait until enough players are ready'; end if;
   r:=bs_private.activity_next(r);
 elsif action='next' and r.stage='reveal' and r.host=me then
   r:=bs_private.activity_next(r);
 elsif action='rematch' and r.stage='finished' and r.host=me then
   update bs_private.activity_seats set ready=false,score=0,private='{}' where code=r.code;
   update bs_private.activity_rooms set round=0,stage='lobby',board='{}',secret='{}',deadline=null where code=r.code returning * into r;
 elsif action='play' then
   perform bs_private.rate_limit('activity_play','1 second');
   if r.game='emoji' and r.stage='guess' and not (player.private ? 'solved') then
     if length(coalesce(answer_input,'')) not between 1 and 70 then raise exception 'Enter a short answer'; end if;
     if exists(select from jsonb_array_elements_text(r.secret->'answers') answer
       where bs_private.activity_plain(answer)=bs_private.activity_plain(answer_input)) then
       update bs_private.activity_seats set score=score+5+greatest(0,ceil(extract(epoch from r.deadline-now())/15)::int),
         private='{"solved":true}' where code=r.code and member=me;
     else
       if coalesce((player.private->>'tries')::int,0)>=8 then raise exception 'No more guesses this round'; end if;
       update bs_private.activity_seats set private=jsonb_build_object('tries',coalesce((player.private->>'tries')::int,0)+1)
         where code=r.code and member=me;
     end if;
     if not exists(select from bs_private.activity_seats where code=r.code and not (private ? 'solved')) then r:=bs_private.activity_finish(r); end if;
   elsif r.game='truth' and r.turn=player.seat and r.stage='choose' and answer_input in ('truth','dare','skip') then
     if answer_input='skip' then r:=bs_private.activity_finish(r);
     else
       select * into prompt from bs_private.activity_prompts p where p.game='truth' and p.active
         and ((answer_input='truth' and p.kind in ('Funny','Gaming','Friendship','General')) or
              (answer_input='dare' and p.kind in ('Creative','Imagination'))) order by (p.kind=r.category) desc nulls last,random() limit 1;
       if not found then raise exception 'No approved prompt of that type'; end if;
       update bs_private.activity_rooms set stage='prompt',board=jsonb_build_object('prompt',prompt.clue,'kind',answer_input),
         deadline=now()+make_interval(secs=>r.seconds) where code=r.code returning * into r;
     end if;
   elsif r.game='truth' and r.turn=player.seat and r.stage='prompt' and answer_input in ('done','skip') then
     r:=bs_private.activity_finish(r);
   elsif r.game='impostor' and r.stage='clue' and r.turn=player.seat then
     if coalesce(answer_input,'') !~ '^[[:alnum:] -]{1,32}$' then raise exception 'Use a short clue with letters and spaces'; end if;
     if bs_private.activity_plain(answer_input)=bs_private.activity_plain(r.secret->>'prompt') then raise exception 'Avoid saying the secret word'; end if;
     select min(s.seat) into n from bs_private.activity_seats s where s.code=r.code and s.seat>player.seat;
     update bs_private.activity_rooms set board=board||jsonb_build_object(player.seat::text,answer_input),
       turn=coalesce(n,turn),stage=case when n is null then 'vote' else 'clue' end,
       deadline=now()+make_interval(secs=>r.seconds) where code=r.code returning * into r;
   elsif r.game='impostor' and r.stage='vote' and not (player.private ? 'vote') then
     if coalesce(answer_input,'') !~ '^([1-9]|1[0-2])$' or answer_input=player.seat::text or not exists(
        select from bs_private.activity_seats where code=r.code and seat::text=answer_input) then raise exception 'Choose another participant'; end if;
     update bs_private.activity_seats set private=private||jsonb_build_object('vote',answer_input::int) where code=r.code and member=me;
     if not exists(select from bs_private.activity_seats where code=r.code and not (private ? 'vote')) then r:=bs_private.activity_finish(r); end if;
   else raise exception 'This action is unavailable right now'; end if;
 elsif action not in ('create','join','state') or action is null then raise exception 'Only the host can do that at this stage'; end if;
 select private into mine from bs_private.activity_seats where code=r.code and member=me;
 if r.game='impostor' and r.stage in ('clue','vote') and not (mine ? 'impostor') then
   mine:=mine||jsonb_build_object('word',r.secret->>'prompt');
 end if;
 return (to_jsonb(r)-'secret'-'host')||jsonb_build_object(
   'isHost',r.host=me,'seat',player.seat,'mine',mine,'title',g.title,'minimum',g.minimum,'maximum',g.maximum,
   'categories',(select coalesce(jsonb_agg(x.kind order by x.kind),'[]') from (
     select distinct kind from bs_private.activity_prompts where game=r.game and active)x),
   'players',(select coalesce(jsonb_agg(jsonb_build_object('seat',s.seat,'ready',s.ready,'score',s.score,
       'host',s.member=r.host,'name',case when m.discoverable or s.member=me then m.display_name else 'Player '||s.seat end,
       'avatar',case when m.discoverable or s.member=me then m.avatar end,'connected',s.touched>now()-interval '90 seconds')
       order by s.seat),'[]') from bs_private.activity_seats s join public.bs_members m on m.id=s.member where s.code=r.code)
 );
end $$;
revoke all on function public.bs_activity(text,jsonb) from public,anon;
grant execute on function public.bs_activity(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
