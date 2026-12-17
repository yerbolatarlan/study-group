-- =========================================================
-- Study Group: database schema for Supabase
-- Paste this whole file into Supabase > SQL Editor > New query > Run.
-- Safe to run on a fresh project. Running it twice fails on "already exists".
-- =========================================================

create extension if not exists pgcrypto;

-- ---------- profiles ----------
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  name           text not null default '' check (char_length(name) <= 30),
  handle         text unique check (handle ~ '^[a-z0-9_.]{2,24}$'),
  bio            text not null default '' check (char_length(bio) <= 240),
  school         text not null default '' check (char_length(school) <= 40),
  studying       text not null default '' check (char_length(studying) <= 40),
  tags           text[] not null default '{}' check (cardinality(tags) <= 8),
  avatar         text check (avatar is null or char_length(avatar) < 200000), -- small data URL
  hue            int not null default 165,
  daily_goal_min int not null default 240 check (daily_goal_min between 30 and 960),
  -- live status, written by the app every ~30 seconds while open
  is_studying    boolean not null default false,
  session_start  timestamptz,
  live_since     timestamptz,
  last_seen      timestamptz not null default now(),
  created_at     timestamptz not null default now()
);

-- Create an empty profile for every new account.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'name', ''), 30));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- study time per day ----------
create table public.study_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day     date not null,
  ms      bigint not null check (ms between 0 and 86400000),
  primary key (user_id, day)
);

-- Upload your days; a day only ever grows (protects against an older device overwriting).
create function public.sync_days(rows jsonb) returns void
language sql security invoker set search_path = public as $$
  insert into public.study_days (user_id, day, ms)
  select auth.uid(), (r ->> 'day')::date, least(greatest((r ->> 'ms')::bigint, 0), 86400000)
  from jsonb_array_elements(rows) as r
  on conflict (user_id, day) do update set ms = greatest(study_days.ms, excluded.ms);
$$;

-- ---------- groups ----------
create table public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 40),
  description text not null default '' check (char_length(description) <= 200),
  emoji       text not null default '✨' check (char_length(emoji) <= 8),
  goal_h      int not null default 40 check (goal_h between 1 and 1000),
  is_public   boolean not null default true,
  invite_code text not null unique default substr(encode(gen_random_bytes(6), 'hex'), 1, 8),
  owner       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table public.group_members (
  group_id  uuid not null references public.groups (id) on delete cascade,
  user_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- Used inside policies; security definer avoids policy recursion.
create function public.is_member(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members where group_id = gid and user_id = auth.uid());
$$;

-- The creator joins their own group automatically.
create function public.add_owner_as_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.group_members (group_id, user_id) values (new.id, new.owner);
  return new;
end $$;

create trigger on_group_created
  after insert on public.groups
  for each row execute function public.add_owner_as_member();

-- Join any group (public or private) with its invite code.
create function public.join_by_code(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into gid from public.groups where invite_code = lower(trim(code));
  if gid is null then raise exception 'No group with that code'; end if;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid())
  on conflict do nothing;
  return gid;
end $$;

-- ---------- friends ----------
create table public.friendships (
  requester  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  addressee  uuid not null references public.profiles (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);

-- =========================================================
-- Row Level Security
-- =========================================================
alter table public.profiles      enable row level security;
alter table public.study_days    enable row level security;
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
alter table public.friendships   enable row level security;

-- profiles: every signed-in user can see profiles; you edit only yours
create policy "profiles readable" on public.profiles for select to authenticated using (true);
create policy "insert own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- study days: readable by signed-in users (leaderboards); you write only yours
create policy "study days readable" on public.study_days for select to authenticated using (true);
create policy "insert own days" on public.study_days for insert to authenticated with check (user_id = auth.uid());
create policy "update own days" on public.study_days for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- groups: public ones are visible to all; private ones only to members
create policy "groups visible" on public.groups for select to authenticated
  using (is_public or owner = auth.uid() or public.is_member(id));
create policy "create group" on public.groups for insert to authenticated with check (owner = auth.uid());
create policy "owner edits group" on public.groups for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "owner deletes group" on public.groups for delete to authenticated using (owner = auth.uid());

-- members: visible if the group is visible to you
create policy "members visible" on public.group_members for select to authenticated
  using (public.is_member(group_id) or exists (select 1 from public.groups g where g.id = group_id and g.is_public));
create policy "join public group" on public.group_members for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.groups g where g.id = group_id and g.is_public));
create policy "leave group or owner removes" on public.group_members for delete to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.groups g where g.id = group_id and g.owner = auth.uid()));

-- friendships: only the two people involved see and change it
create policy "see own friendships" on public.friendships for select to authenticated
  using (auth.uid() in (requester, addressee));
create policy "send request" on public.friendships for insert to authenticated
  with check (requester = auth.uid() and status = 'pending');
create policy "accept request" on public.friendships for update to authenticated
  using (addressee = auth.uid()) with check (addressee = auth.uid() and status = 'accepted');
create policy "remove friendship" on public.friendships for delete to authenticated
  using (auth.uid() in (requester, addressee));

-- Nothing is readable without signing in.
revoke all on all tables in schema public from anon;
revoke execute on function public.sync_days(jsonb), public.join_by_code(text) from anon, public;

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
