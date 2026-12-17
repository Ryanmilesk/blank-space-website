begin;
alter table public.bs_art drop constraint bs_art_slot_check,
 add constraint bs_art_slot_check check(slot in ('logo','favicon','bits','origin','explorer','creator','architect','visionary','infinite',
 'cube','prism','robot','knight','ghost','cat','hood','astronaut','coder','animator','chess','stack','three','radio','podcast','pairs','switchboard','words','tiles','signal','sudoku','merge','activity-knockout','activity-colour',
 'award-daily','award-lesson','award-tutorial','award-streak','award-mission','award-game','award-competition','award-puzzle','award-practice','award-milestone',
 'event','announcement','season','banner','frame','badge','theme','border','title','lesson','portrait','name')
 or slot ~ '^department-[a-z][a-z0-9-]{1,31}$'
 or slot ~ '^(item|lesson|milestone|event|announcement|track)-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
 or slot = 'voice-default'
 or slot ~ '^voice-(icon|banner)-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
 or slot ~ '^collection-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}-(avatar|banner|decoration|effect|sticker|companion|collectible|theme)$');

update bs_private.activity_games set enabled=true where game in ('knockout','colour');

create function bs_private.activity_colour_deck() returns jsonb
language sql volatile set search_path='' as $$
 select jsonb_agg(card order by random()) from (
   select colour||':'||rune as card from unnest(array['coral','mint','violet','gold']) colour
    cross join unnest(array['spark','leaf','wave','reverse','surge','shield']) rune
    cross join generate_series(1,3)
   union all select 'wild:shift' from generate_series(1,5)
 ) cards;
$$;

create function bs_private.activity_colour_draw(r bs_private.activity_rooms, target int, quantity int)
returns bs_private.activity_rooms language plpgsql set search_path='' as $$
declare deck jsonb:=r.secret->'deck'; drawn jsonb; rest jsonb;
begin
 if jsonb_array_length(deck)<quantity then deck:=bs_private.activity_colour_deck(); end if;
 select coalesce(jsonb_agg(card order by idx) filter(where idx<=quantity),'[]'),
   coalesce(jsonb_agg(card order by idx) filter(where idx>quantity),'[]') into drawn,rest
 from jsonb_array_elements(deck) with ordinality d(card,idx);
 update bs_private.activity_seats set private=jsonb_set(private,'{hand}',coalesce(private->'hand','[]')||drawn)
  where code=r.code and seat=target;
 r.secret:=jsonb_build_object('deck',rest);
 return r;
end $$;

create function bs_private.activity_arcade_begin(r bs_private.activity_rooms)
returns bs_private.activity_rooms language plpgsql set search_path='' as $$
declare member_seat int; n int:=0;
begin
 if r.game='colour' then
   r.stage:='cards';
   r.secret:=jsonb_build_object('deck',bs_private.activity_colour_deck());
   for member_seat in select seat from bs_private.activity_seats where code=r.code order by seat loop
     r:=bs_private.activity_colour_draw(r,member_seat,5);
   end loop;
   r.board:=jsonb_build_object('colour','coral','rune','spark','top','coral:spark',
                              'direction',1,'step',0,'event','Match a colour or rune, or draw a card.');
 else
   r.stage:='arena';
   r.secret:='{}';
   r.board:=jsonb_build_object('fighters','{}'::jsonb,'step',0,'event','Push rivals off the platform.');
   for member_seat in select seat from bs_private.activity_seats where code=r.code order by seat loop
     r.board:=jsonb_set(r.board,array['fighters',member_seat::text],
       jsonb_build_object('x',(array[-3,3,-1,1])[n+1],'lives',3,'guard',false));
     n:=n+1;
   end loop;
 end if;
 r.board:=r.board||jsonb_build_object('roundKey',gen_random_uuid());
 return r;
end $$;

create function bs_private.activity_arcade_turn(r bs_private.activity_rooms, p jsonb, timeout boolean)
returns bs_private.activity_rooms language plpgsql set search_path='' as $$
declare
 move text:=p->>'value'; actor int:=r.turn; next_seat int; step int:=(r.board->>'step')::int;
 hand jsonb; deck_card text; suit text; rune text; new_suit text; event_text text; idx int;
 direction int; win_seat int; automatic_end boolean:=false;
 fighters jsonb; fighter jsonb; rival jsonb; xpos int; landing int; rival_seat int; rival_x int;
 lives int; respawn int;
begin
 if not timeout and ((p->>'step') is distinct from step::text or
     (p->>'roundKey') is distinct from (r.board->>'roundKey')) then
   raise exception 'The turn changed. Try again';
 end if;
 if r.game='colour' then
   direction:=(r.board->>'direction')::int;
   select private->'hand' into hand from bs_private.activity_seats where code=r.code and seat=actor;
   if timeout or move='draw' then
     r:=bs_private.activity_colour_draw(r,actor,1);
     event_text:=case when timeout then 'Time ran out. A card was drawn.' else 'Drew a card.' end;
   else
     if coalesce(move,'') !~ '^play:[0-9]{1,3}$' then raise exception 'Choose a card or draw'; end if;
     idx:=split_part(move,':',2)::int;
     deck_card:=hand->>idx;
     if deck_card is null then raise exception 'That card is no longer in your hand'; end if;
     suit:=split_part(deck_card,':',1); rune:=split_part(deck_card,':',2);
     if suit<>'wild' and suit<>r.board->>'colour' and rune<>r.board->>'rune' then
       raise exception 'Match the active colour or rune';
     end if;
     new_suit:=case when suit='wild' then p->>'colour' else suit end;
     if coalesce(new_suit,'') not in ('coral','mint','violet','gold') then raise exception 'Choose an active colour'; end if;
     update bs_private.activity_seats set private=jsonb_set(private,'{hand}',hand-idx)
       where code=r.code and seat=actor;
     r.board:=r.board||jsonb_build_object('top',deck_card,'colour',new_suit,'rune',rune);
     if jsonb_array_length(hand)=1 then win_seat:=actor; automatic_end:=true; end if;
     if rune='reverse' then direction:=-direction; end if;
     if rune='shield' then
       update bs_private.activity_seats set private=private||'{"shield":true}'::jsonb where code=r.code and seat=actor;
     end if;
     event_text:=initcap(rune)||' played by Player '||actor||'.';
   end if;
   select seat into next_seat from bs_private.activity_seats where code=r.code
     order by case when (seat-actor)*direction>0 then 0 else 1 end,seat*direction limit 1;
   if not automatic_end and rune='surge' then
     if exists(select from bs_private.activity_seats where code=r.code and seat=next_seat and private ? 'shield') then
       update bs_private.activity_seats set private=private-'shield' where code=r.code and seat=next_seat;
       event_text:='Player '||next_seat||' blocked Surge with a shield.';
     else
       r:=bs_private.activity_colour_draw(r,next_seat,2);
       event_text:='Surge: Player '||next_seat||' drew two cards.';
     end if;
   end if;
   if not automatic_end and step>=119 then
     select case when count(*)=1 then min(seat) end into win_seat from bs_private.activity_seats where code=r.code
       and jsonb_array_length(private->'hand')=(select min(jsonb_array_length(private->'hand')) from bs_private.activity_seats where code=r.code);
     automatic_end:=true;
   end if;
   r.board:=r.board||jsonb_build_object('direction',direction);
 else
   fighters:=r.board->'fighters'; fighter:=fighters->actor::text; xpos:=(fighter->>'x')::int;
   if timeout then move:='guard'; end if;
   if coalesce(move,'') not in ('left','right','jump-left','jump-right','strike-left','strike-right','guard') then
     raise exception 'Choose an arena move';
   end if;
   fighter:=jsonb_set(fighter,'{guard}',to_jsonb(move='guard'));
   if move in ('left','right','jump-left','jump-right') then
     landing:=xpos+case move when 'left' then -1 when 'right' then 1 when 'jump-left' then -2 else 2 end;
     if abs(landing)>4 then raise exception 'Land on the platform'; end if;
     if exists(select from jsonb_each(fighters) f where f.key<>actor::text and
       (f.value->>'lives')::int>0 and (f.value->>'x')::int=landing) then raise exception 'That tile is occupied'; end if;
     fighter:=jsonb_set(fighter,'{x}',to_jsonb(landing));
     event_text:='Player '||actor||' moved.';
   elsif move in ('strike-left','strike-right') then
     direction:=case when move='strike-left' then -1 else 1 end;
     select f.key::int,f.value into rival_seat,rival from jsonb_each(fighters) f where
       (f.value->>'lives')::int>0 and (f.value->>'x')::int=xpos+direction;
     if rival_seat is null then raise exception 'Strike an adjacent player'; end if;
     rival_x:=(rival->>'x')::int;
     if (rival->>'guard')::boolean then
       rival:=jsonb_set(rival,'{guard}','false');
       event_text:='Player '||rival_seat||' blocked the strike.';
     else
       landing:=rival_x+2*direction;
       -- A fighter cannot be pushed into an occupied tile. Advance until open or off the edge.
       while abs(landing)<=4 and exists(select from jsonb_each(fighters) f where f.key<>rival_seat::text and
         (f.value->>'lives')::int>0 and (f.value->>'x')::int=landing) loop
         landing:=landing+direction;
       end loop;
       if abs(landing)>4 then
         lives:=(rival->>'lives')::int-1;
         rival:=jsonb_set(rival,'{lives}',to_jsonb(lives));
         if lives>0 then
           select x into respawn from generate_series(-3,3) x where not exists(
             select from jsonb_each(fighters) f where f.key<>rival_seat::text and
              (f.value->>'lives')::int>0 and (f.value->>'x')::int=x
           ) order by abs(x),x limit 1;
           landing:=respawn;
         end if;
         event_text:='Player '||rival_seat||' lost a life.';
       else event_text:='Player '||actor||' knocked Player '||rival_seat||' back.'; end if;
       rival:=jsonb_set(rival,'{x}',to_jsonb(landing));
     end if;
     fighters:=jsonb_set(fighters,array[rival_seat::text],rival);
   else event_text:=case when timeout then 'Time ran out. Player '||actor||' guarded.' else 'Player '||actor||' guarded.' end;
   end if;
   fighters:=jsonb_set(fighters,array[actor::text],fighter);
   select min(key::int) into next_seat from jsonb_each(fighters) where (value->>'lives')::int>0 and key::int>actor;
   if next_seat is null then select min(key::int) into next_seat from jsonb_each(fighters) where (value->>'lives')::int>0; end if;
   if (select count(*) from jsonb_each(fighters) where (value->>'lives')::int>0)=1 then
     win_seat:=next_seat; automatic_end:=true;
   elsif step>=71 then
     select case when count(*)=1 then min(key::int) end into win_seat from jsonb_each(fighters) where (value->>'lives')::int=
       (select max((f.value->>'lives')::int) from jsonb_each(fighters) f);
     automatic_end:=true;
   end if;
   r.board:=r.board||jsonb_build_object('fighters',fighters);
 end if;

 if automatic_end and win_seat is not null then
   update bs_private.activity_seats set score=score+1 where code=r.code and seat=win_seat;
   r.board:=r.board||jsonb_build_object('winner',win_seat);
 elsif automatic_end then r.board:=r.board||jsonb_build_object('draw',true);
 end if;
 r.board:=r.board||jsonb_build_object('step',step+1,'event',event_text);
 update bs_private.activity_rooms set board=r.board,secret=r.secret,turn=next_seat,
   stage=case when not automatic_end then r.stage when r.round>=r.rounds then 'finished' else 'reveal' end,
   deadline=case when automatic_end then null else now()+make_interval(secs=>r.seconds) end
   where code=r.code returning * into r;
 return r;
end $$;
revoke all on function bs_private.activity_colour_deck(),
 bs_private.activity_colour_draw(bs_private.activity_rooms,int,int),
 bs_private.activity_arcade_begin(bs_private.activity_rooms),
 bs_private.activity_arcade_turn(bs_private.activity_rooms,jsonb,boolean) from public,anon,authenticated;
create or replace function bs_private.activity_next(r bs_private.activity_rooms) returns bs_private.activity_rooms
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
 if r.game in ('colour','knockout') then
   r:=bs_private.activity_arcade_begin(r);
 elsif r.game='emoji' then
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
create or replace function public.bs_activity(action text,p jsonb default '{}') returns jsonb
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
   if r.stage in ('cards','arena') then
     r:=bs_private.activity_arcade_turn(r,'{}',true);
   elsif r.stage='clue' then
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
   if r.stage in ('cards','arena') and r.turn=player.seat then
     r:=bs_private.activity_arcade_turn(r,p,false);
   elsif r.game='emoji' and r.stage='guess' and not (player.private ? 'solved') then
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
       'cards',case when r.game='colour' then coalesce(jsonb_array_length(s.private->'hand'),0) end,
       'host',s.member=r.host,'name',case when m.discoverable or s.member=me then m.display_name else 'Player '||s.seat end,
       'avatar',case when m.discoverable or s.member=me then m.avatar end,'connected',s.touched>now()-interval '90 seconds')
       order by s.seat),'[]') from bs_private.activity_seats s join public.bs_members m on m.id=s.member where s.code=r.code)
 );
end $$;
revoke all on function public.bs_activity(text,jsonb) from public,anon;
grant execute on function public.bs_activity(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
