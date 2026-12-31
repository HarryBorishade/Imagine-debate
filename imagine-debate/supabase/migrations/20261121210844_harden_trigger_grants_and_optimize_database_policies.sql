
revoke execute on function public.handle_new_user(), public.sync_profile_username(), public.rls_auto_enable()
  from public, anon, authenticated;

alter policy debates_insert_own on public.debates with check (
  created_by = (select auth.uid()) and status = 'waiting' and winning_side is null
  and rating_applied = false and for_player_id is null and against_player_id is null
);
alter policy debates_select_participant on public.debates using (
  (select auth.uid()) = created_by or (select auth.uid()) = for_player_id
  or (select auth.uid()) = against_player_id
);
alter policy enquiries_insert_anyone on public.enquiries with check (
  user_id is null or user_id = (select auth.uid())
);
alter policy messages_select_participant on public.messages using (
  exists (select 1 from public.debates d where d.id = messages.debate_id::text
    and ((select auth.uid()) = d.created_by or (select auth.uid()) = d.for_player_id
      or (select auth.uid()) = d.against_player_id))
);
alter policy profiles_select_owner on public.profiles using (id = (select auth.uid()));
alter policy reports_insert_participant on public.reports with check (
  reporter_id = (select auth.uid()) and debate_id is not null
  and exists (select 1 from public.debates d where d.id = reports.debate_id
    and ((select auth.uid()) = d.created_by or (select auth.uid()) = d.for_player_id
      or (select auth.uid()) = d.against_player_id)
    and (reports.reported_user_id is null or reports.reported_user_id = d.for_player_id
      or reports.reported_user_id = d.against_player_id))
);
create index debates_against_player_id_idx on public.debates (against_player_id);
create index debates_created_by_idx on public.debates (created_by);
create index debates_for_player_id_idx on public.debates (for_player_id);
create index enquiries_user_id_idx on public.enquiries (user_id);
create index reports_debate_id_idx on public.reports (debate_id);
create index reports_reported_user_id_idx on public.reports (reported_user_id);
create index reports_reporter_id_idx on public.reports (reporter_id);
