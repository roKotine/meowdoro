-- =============================================================================
-- 006: Focus cycles (3 focus sessions with breaks in between) + new rewards.
--
-- Timeline of a cycle (F = focus length, B = break length):
--   focus 1 | break 1 | focus 2 | break 2 | focus 3      (total 3F + 2B)
-- The server stores start/pause/skip times; the position in the timeline is
--   (pause time or now) - started_at - paused_total + skipped_total
-- Skipping a break adds the rest of that break to skipped_total.
--
-- Rewards (must match src/core/rewards.ts):
--   1 coin + 1 XP per full focused minute (breaks earn nothing)
--   +5 bonus coins per 10 focused minutes (counted across the whole cycle)
--   3 sessions completed: bonus x3, 2 sessions: bonus x2 (shown as Session Bonus)
-- A finished cycle waits as "unclaimed" until the player presses CLAIM.
-- =============================================================================

create table public.focus_cycles (
  id                 bigint generated always as identity primary key,
  user_id            uuid not null references public.profiles (id) on delete cascade,
  focus_minutes      integer not null check (focus_minutes between 5 and 90),
  break_minutes      integer not null check (break_minutes between 5 and 30),
  started_at         timestamptz not null default now(),
  paused_at          timestamptz,
  paused_total       interval not null default interval '0',
  skipped_total      interval not null default interval '0',
  ended_at           timestamptz,
  claimed_at         timestamptz,
  -- Filled in when the cycle ends:
  minutes            integer,
  sessions_completed integer,
  coins              integer,
  bonus              integer,
  session_bonus      integer,
  total              integer,
  xp                 integer
);

-- One cycle per player that isn't claimed yet (running or waiting for CLAIM).
create unique index focus_cycles_one_open_idx
  on public.focus_cycles (user_id) where claimed_at is null;

alter table public.focus_cycles enable row level security;

create policy "Players can read their own focus cycles"
  on public.focus_cycles for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.focus_cycles to authenticated;
revoke insert, update, delete, truncate on public.focus_cycles from anon, authenticated;
revoke all on public.focus_cycles from anon;

-- ---- Helpers ----------------------------------------------------------------

-- Seconds into the cycle timeline (never past the end).
create function private.cycle_position(c public.focus_cycles)
returns double precision
language sql
stable
set search_path = ''
as $$
  select least(
    greatest(extract(epoch from (coalesce(c.paused_at, now()) - c.started_at - c.paused_total + c.skipped_total)), 0),
    (3 * c.focus_minutes + 2 * c.break_minutes) * 60.0
  );
$$;

-- Reward breakdown for a cycle that stopped at p_pos seconds.
create function private.cycle_reward(p_focus_minutes integer, p_break_minutes integer, p_pos double precision)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  f         double precision := p_focus_minutes * 60;
  b         double precision := p_break_minutes * 60;
  pos       double precision := p_pos;
  boundary  double precision;
  focused   double precision := 0;
  completed integer := 0;
  v_minutes integer;
  v_bonus   integer;
  v_mult    integer;
begin
  for k in 0..2 loop
    boundary := k * (f + b) + f;
    -- 5-second grace so network delay at the very end can't cost a session.
    if pos >= boundary - 5 and pos < boundary then
      pos := boundary;
    end if;
    focused := focused + least(greatest(pos - k * (f + b), 0), f);
    if pos >= boundary then
      completed := completed + 1;
    end if;
  end loop;

  v_minutes := floor(focused / 60)::integer;        -- only full minutes count
  v_bonus   := (v_minutes / 10) * 5;                -- +5 per 10 focused minutes
  v_mult    := case when completed >= 3 then 3 when completed = 2 then 2 else 1 end;

  return jsonb_build_object(
    'minutes',            v_minutes,
    'sessions_completed', completed,
    'coins',              v_minutes,
    'bonus',              v_bonus,
    'session_bonus',      v_bonus * (v_mult - 1),
    'total',              v_minutes + v_bonus * v_mult,
    'xp',                 v_minutes
  );
end;
$$;

create function private.cycle_json(c public.focus_cycles)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id',            c.id,
    'focus_minutes', c.focus_minutes,
    'break_minutes', c.break_minutes,
    'started_at_ms', floor(extract(epoch from c.started_at) * 1000),
    'paused_at_ms',  case when c.paused_at is null then null
                          else floor(extract(epoch from c.paused_at) * 1000) end,
    'paused_ms',     floor(extract(epoch from c.paused_total) * 1000),
    'skipped_ms',    floor(extract(epoch from c.skipped_total) * 1000),
    'server_now_ms', floor(extract(epoch from now()) * 1000),
    'summary',       case when c.ended_at is null then null else jsonb_build_object(
                       'minutes',            c.minutes,
                       'sessions_completed', c.sessions_completed,
                       'coins',              c.coins,
                       'bonus',              c.bonus,
                       'session_bonus',      c.session_bonus,
                       'total',              c.total,
                       'xp',                 c.xp) end
  );
$$;

-- Ends a running cycle and stores its reward (not paid until claimed).
create function private.finish_cycle(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.focus_cycles;
  r jsonb;
begin
  select * into c from public.focus_cycles
  where id = p_id and ended_at is null
  for update;
  if not found then
    return;
  end if;

  r := private.cycle_reward(c.focus_minutes, c.break_minutes, private.cycle_position(c));

  update public.focus_cycles
  set ended_at = now(),
      paused_at = null,
      minutes = (r ->> 'minutes')::integer,
      sessions_completed = (r ->> 'sessions_completed')::integer,
      coins = (r ->> 'coins')::integer,
      bonus = (r ->> 'bonus')::integer,
      session_bonus = (r ->> 'session_bonus')::integer,
      total = (r ->> 'total')::integer,
      xp = (r ->> 'xp')::integer
  where id = c.id;
end;
$$;

-- Pays out an ended cycle.
create function private.claim_cycle(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.focus_cycles;
begin
  perform private.finish_cycle(p_id);

  update public.focus_cycles
  set claimed_at = now()
  where id = p_id and claimed_at is null
  returning * into c;
  if not found then
    return;
  end if;

  update public.profiles
  set coins = coins + c.total,
      total_xp = total_xp + c.xp,
      total_focus_minutes = total_focus_minutes + c.minutes
  where id = c.user_id;
end;
$$;

-- The player's unclaimed cycle (locked), ending it first if its time is up.
create function private.open_cycle()
returns public.focus_cycles
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.focus_cycles;
begin
  select * into c from public.focus_cycles
  where user_id = auth.uid() and claimed_at is null
  for update;
  if not found then
    return null;
  end if;

  if c.ended_at is null
     and private.cycle_position(c) >= (3 * c.focus_minutes + 2 * c.break_minutes) * 60 then
    perform private.finish_cycle(c.id);
    select * into c from public.focus_cycles where id = c.id;
  end if;
  return c;
end;
$$;

-- ---- Functions the website calls ----------------------------------------------

create function public.get_focus_cycle()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.focus_cycles := private.open_cycle();
begin
  if c.id is null then
    return null;
  end if;
  return private.cycle_json(c);
end;
$$;

create function public.start_focus_cycle(p_focus_minutes integer, p_break_minutes integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  old   public.focus_cycles;
  c     public.focus_cycles;
begin
  if v_uid is null then
    raise exception 'Not logged in';
  end if;
  if p_focus_minutes is null or p_focus_minutes not between 5 and 90 then
    raise exception 'Focus length must be 5-90 minutes';
  end if;
  if p_break_minutes is null or p_break_minutes not between 5 and 30 then
    raise exception 'Break length must be 5-30 minutes';
  end if;

  -- An old cycle still open (another tab, unclaimed summary): pay it out first
  -- so no coins are ever lost.
  old := private.open_cycle();
  if old.id is not null then
    perform private.claim_cycle(old.id);
  end if;

  insert into public.focus_cycles (user_id, focus_minutes, break_minutes)
  values (v_uid, p_focus_minutes, p_break_minutes)
  returning * into c;
  return private.cycle_json(c);
end;
$$;

create function public.pause_focus_cycle()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.focus_cycles := private.open_cycle();
begin
  if c.id is null then
    return null;
  end if;
  if c.ended_at is null and c.paused_at is null then
    update public.focus_cycles set paused_at = now() where id = c.id returning * into c;
  end if;
  return private.cycle_json(c);
end;
$$;

create function public.resume_focus_cycle()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.focus_cycles := private.open_cycle();
begin
  if c.id is null then
    return null;
  end if;
  if c.ended_at is null and c.paused_at is not null then
    update public.focus_cycles
    set paused_total = paused_total + (now() - paused_at),
        paused_at = null
    where id = c.id
    returning * into c;
  end if;
  return private.cycle_json(c);
end;
$$;

-- Skips the rest of the current break (does nothing during focus).
create function public.skip_break()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c   public.focus_cycles := private.open_cycle();
  f   double precision;
  b   double precision;
  pos double precision;
  k   integer;
begin
  if c.id is null then
    return null;
  end if;
  if c.ended_at is null then
    f   := c.focus_minutes * 60;
    b   := c.break_minutes * 60;
    pos := private.cycle_position(c);
    k   := floor(pos / (f + b))::integer;
    if k < 2 and pos - k * (f + b) >= f then
      update public.focus_cycles
      set skipped_total = skipped_total + make_interval(secs => (k + 1) * (f + b) - pos)
      where id = c.id
      returning * into c;
    end if;
  end if;
  return private.cycle_json(c);
end;
$$;

-- END SESSION: stops the cycle and returns it with its summary (not paid yet).
create function public.end_focus_cycle()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.focus_cycles := private.open_cycle();
begin
  if c.id is null then
    return null;
  end if;
  perform private.finish_cycle(c.id);
  select * into c from public.focus_cycles where id = c.id;
  return private.cycle_json(c);
end;
$$;

-- CLAIM: pays the summary out. Returns the summary.
create function public.claim_focus_cycle()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.focus_cycles := private.open_cycle();
begin
  if c.id is null then
    return null;
  end if;
  perform private.claim_cycle(c.id);
  select * into c from public.focus_cycles where id = c.id;
  return private.cycle_json(c) -> 'summary';
end;
$$;

revoke execute on function public.get_focus_cycle() from public, anon;
revoke execute on function public.start_focus_cycle(integer, integer) from public, anon;
revoke execute on function public.pause_focus_cycle() from public, anon;
revoke execute on function public.resume_focus_cycle() from public, anon;
revoke execute on function public.skip_break() from public, anon;
revoke execute on function public.end_focus_cycle() from public, anon;
revoke execute on function public.claim_focus_cycle() from public, anon;
grant execute on function public.get_focus_cycle() to authenticated;
grant execute on function public.start_focus_cycle(integer, integer) to authenticated;
grant execute on function public.pause_focus_cycle() to authenticated;
grant execute on function public.resume_focus_cycle() to authenticated;
grant execute on function public.skip_break() to authenticated;
grant execute on function public.end_focus_cycle() to authenticated;
grant execute on function public.claim_focus_cycle() to authenticated;

revoke execute on all functions in schema private from public, anon, authenticated;

-- ---- Retire the old single-session timer ----------------------------------------
-- Pay out any old session still running, then remove its functions.
select private.finish_session(id) from public.focus_sessions where ended_at is null;

drop function public.get_active_focus();
drop function public.start_focus(integer);
drop function public.pause_focus();
drop function public.resume_focus();
drop function public.end_focus();
