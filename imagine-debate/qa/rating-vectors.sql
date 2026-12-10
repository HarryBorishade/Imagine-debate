\set ON_ERROR_STOP on
begin;
do $$ declare a uuid; b uuid; v record; room_code text; ar int; br int; aw int; al int; ad int; bw int; bl int; bd int;
begin
 select id into a from auth.users where raw_app_meta_data->>'debate_age_16'='true' order by id limit 1;
 select id into b from auth.users where id<>a and raw_app_meta_data->>'debate_age_16'='true' order by id limit 1;
 for v in select * from (values (400,400,'for',16),(400,400,'against',-16),(400,400,'draw',0),(600,400,'for',8),(400,600,'for',24),(600,400,'against',-24)) x(ra,rb,side,delta) loop
  for ranked_mode in 0..1 loop
   update public.profiles set rating=case when id=a then v.ra else v.rb end,wins=0,losses=0,draws=0 where id in(a,b);
   room_code:=gen_random_uuid()::text;
   insert into public.debates(id,topic,status,created_by,for_player_id,against_player_id,ranked)
    values(room_code,'Synthetic vector','active',a,a,b,ranked_mode=1);
   perform public.apply_debate_result(room_code,a,b,v.side,'ai_judged',ranked_mode=1);
   select rating,wins,losses,draws into ar,aw,al,ad from public.profiles where id=a;
   select rating,wins,losses,draws into br,bw,bl,bd from public.profiles where id=b;
   if ar<>v.ra+v.delta*ranked_mode or br<>v.rb-v.delta*ranked_mode or
      aw<>(v.side='for')::int*ranked_mode or al<>(v.side='against')::int*ranked_mode or ad<>(v.side='draw')::int*ranked_mode or
      aw<>bl or al<>bw or ad<>bd then raise exception 'Vector failed %/% % -> %/%',v.ra,v.rb,v.side,ar,br;end if;
   raise notice 'P01-U %/% % ranked=% -> %/%',v.ra,v.rb,v.side,ranked_mode,ar,br;
  end loop;
 end loop;
end $$;
rollback;
