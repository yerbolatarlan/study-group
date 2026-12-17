-- Table and function access for signed-in users.
-- New Supabase projects do not grant these automatically. Row Level Security
-- policies in schema.sql still decide which rows each user can see and change.
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles, public.study_days, public.groups, public.group_members, public.friendships
  to authenticated;
grant execute on function
  public.sync_days(jsonb), public.join_by_code(text), public.is_member(uuid)
  to authenticated;
