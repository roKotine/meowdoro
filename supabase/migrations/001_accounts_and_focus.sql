-- =============================================================================
-- MeowDoro - Milestone 1: accounts, player profiles, server-validated focus
-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> Run.
-- =============================================================================

-- Helper functions live in a "private" schema, which the website cannot call.
create schema if not exists private;

-- -----------------------------------------------------------------------------
-- PROFILES: one row per player. Players can READ their own row but never
-- write to it directly; only the server functions below change balances.
-- -----------------------------------------------------------------------------
create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  username            text not null check (username ~ '^[A-Za-z0-9_]{3,16}$'),
  coins               integer not null default 0 check (coins >= 0),
  total_xp            integer not null default 0 check (total_xp >= 0),
  total_focus_minutes integer not null default 0 check (total_focus_minutes >= 0),
  created_at          timestamptz not null default now()
);

-- Usernames are unique, ignoring upper/lower case ("MochiCat" = "mochicat").
create unique index profiles_username_lower_idx on public.profiles (lower(username));

alter table public.profiles enable row level security;

create policy "Players can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

-- Create the profile automatically when an account is registered.
-- The username is passed in the sign-up metadata.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, new.raw_user_meta_data ->> 'username');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Lets the register page check whether a username is free.
create function public.is_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.profiles where lower(username) = lower(p_username)
  );
$$;

revoke execute on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- FOCUS SESSIONS: the server records start/pause/end times with ITS OWN clock
-- and calculates rewards itself. The browser only says "start/pause/stop".
-- -----------------------------------------------------------------------------
create table public.focus_sessions (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  planned_minutes integer not null check (planned_minutes between 1 and 180),
  started_at      timestamptz not null default now(),
  paused_at       timestamptz,
  paused_total    interval not null default interval '0',
  ended_at        timestamptz,
  minutes_awarded integer,
  coins_awarded   integer,
  xp_awarded      integer
);

-- A player can only have one running session at a time.
create unique index focus_sessions_one_active_idx
  on public.focus_sessions (user_id) where ended_at is null;

alter table public.focus_sessions enable row level security;

create policy "Players can read their own sessions"
  on public.focus_sessions for select to authenticated
  using (user_id = (select auth.uid()));

-- Coin rate: 1/min for minutes 1-10, 2/min for 11-20, ... capped at 5/min.
-- Must match src/core/rewards.ts.
create function private.coins_for_minutes(p_minutes integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(sum(least(5, (k - 1) / 10 + 1)), 0)::integer
  from generate_series(1, greatest(p_minutes, 0)) as k;
$$;

-- Session data sent to the browser (times as epoch milliseconds).
create function private.session_json(s public.focus_sessions)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id',              s.id,
    'planned_minutes', s.planned_minutes,
    'started_at_ms',   floor(extract(epoch from s.started_at) * 1000),
    'paused_at_ms',    case when s.paused_at is null then null
                            else floor(extract(epoch from s.paused_at) * 1000) end,
    'paused_ms',       floor(extract(epoch from s.paused_total) * 1000),
    'server_now_ms',   floor(extract(epoch from now()) * 1000)
  );
$$;

-- Ends a session, calculates the reward from server timestamps, pays it out.
create function private.finish_session(p_session_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s         public.focus_sessions;
  v_seconds double precision;
  v_minutes integer;
  v_coins   integer;
begin
  select * into s from public.focus_sessions
  where id = p_session_id and ended_at is null
  for update;

  if not found then
    return null;
  end if;

  -- Focused time = (end or pause time) - start - time spent paused,
  -- never more than the planned length of the session.
  v_seconds := extract(epoch from (coalesce(s.paused_at, now()) - s.started_at - s.paused_total));
  v_seconds := least(greatest(v_seconds, 0), s.planned_minutes * 60);
  -- 5-second grace so network delay at the very end can't cost a minute.
  if v_seconds >= s.planned_minutes * 60 - 5 then
    v_seconds := s.planned_minutes * 60;
  end if;
  v_minutes := floor(v_seconds / 60)::integer;   -- only full minutes count
  v_coins   := private.coins_for_minutes(v_minutes);

  update public.focus_sessions
  set ended_at = now(),
      paused_at = null,
      minutes_awarded = v_minutes,
      coins_awarded = v_coins,
      xp_awarded = v_minutes
  where id = s.id;

  update public.profiles
  set coins = coins + v_coins,
      total_xp = total_xp + v_minutes,          -- XP: flat 1 per minute
      total_focus_minutes = total_focus_minutes + v_minutes
  where id = s.user_id;

  return jsonb_build_object('minutes', v_minutes, 'coins', v_coins, 'xp', v_minutes);
end;
$$;

-- ---- Functions the website calls -------------------------------------------

create function public.get_active_focus()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.focus_sessions;
begin
  select * into s from public.focus_sessions
  where user_id = auth.uid() and ended_at is null;
  if not found then
    return null;
  end if;
  return private.session_json(s);
end;
$$;

create function public.start_focus(p_planned_minutes integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_old bigint;
  s     public.focus_sessions;
begin
  if v_uid is null then
    raise exception 'Not logged in';
  end if;
  if p_planned_minutes is null or p_planned_minutes not between 1 and 180 then
    raise exception 'Session length must be 1-180 minutes';
  end if;

  -- If an old session is still open (e.g. another tab), finish it first.
  select id into v_old from public.focus_sessions
  where user_id = v_uid and ended_at is null;
  if found then
    perform private.finish_session(v_old);
  end if;

  insert into public.focus_sessions (user_id, planned_minutes)
  values (v_uid, p_planned_minutes)
  returning * into s;

  return private.session_json(s);
end;
$$;

create function public.pause_focus()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.focus_sessions;
begin
  update public.focus_sessions
  set paused_at = now()
  where user_id = auth.uid() and ended_at is null and paused_at is null
  returning * into s;

  if not found then
    select * into s from public.focus_sessions
    where user_id = auth.uid() and ended_at is null;
    if not found then
      return null;
    end if;
  end if;
  return private.session_json(s);
end;
$$;

create function public.resume_focus()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.focus_sessions;
begin
  update public.focus_sessions
  set paused_total = paused_total + (now() - paused_at),
      paused_at = null
  where user_id = auth.uid() and ended_at is null and paused_at is not null
  returning * into s;

  if not found then
    select * into s from public.focus_sessions
    where user_id = auth.uid() and ended_at is null;
    if not found then
      return null;
    end if;
  end if;
  return private.session_json(s);
end;
$$;

create function public.end_focus()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  select id into v_id from public.focus_sessions
  where user_id = auth.uid() and ended_at is null;
  if not found then
    return null;
  end if;
  return private.finish_session(v_id);
end;
$$;

-- Only logged-in players may call the focus functions.
revoke execute on function public.get_active_focus() from public, anon;
revoke execute on function public.start_focus(integer) from public, anon;
revoke execute on function public.pause_focus() from public, anon;
revoke execute on function public.resume_focus() from public, anon;
revoke execute on function public.end_focus() from public, anon;
grant execute on function public.get_active_focus() to authenticated;
grant execute on function public.start_focus(integer) to authenticated;
grant execute on function public.pause_focus() to authenticated;
grant execute on function public.resume_focus() to authenticated;
grant execute on function public.end_focus() to authenticated;

-- Belt and braces: the website may only READ these tables (RLS also blocks writes).
revoke insert, update, delete, truncate on public.profiles from anon, authenticated;
revoke insert, update, delete, truncate on public.focus_sessions from anon, authenticated;
revoke all on public.profiles, public.focus_sessions from anon;

-- Private helpers: nobody calls these directly.
revoke all on schema private from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
