-- =============================================================================
-- MeowDoro: migration 009 - BAIT (Wiggly Worms)
--   * Every cast uses 1 worm (even trash / escapes). REEL too early = refund.
--   * Earned from focus: 1 worm per focused minute, x2 if 2 sessions were
--     completed, x3 if all 3 were. Paid together with the coins on CLAIM.
--   * 25 free starter worms for every account (old and new).
--   * Buy more: 1 worm or a pack (prices in fishing_settings).
--   * No fishing while a focus session is running (or paused); a line still
--     in the water when focus starts again is reeled in with the worm refunded.
-- Run once in the Supabase SQL Editor, after 008.
-- =============================================================================

-- ---- Columns -------------------------------------------------------------------
alter table public.profiles
  add column bait integer not null default 25 check (bait >= 0);   -- starter worms

alter table public.focus_cycles
  add column worms integer;

alter table public.fishing_settings
  add column bait_price      integer not null default 12  check (bait_price >= 0),
  add column bait_pack_size  integer not null default 10  check (bait_pack_size >= 1),
  add column bait_pack_price integer not null default 100 check (bait_pack_price >= 0);

-- -----------------------------------------------------------------------------
-- Focus cycle rewards: + worms = minutes x session multiplier.
-- (must match src/core/rewards.ts)
-- -----------------------------------------------------------------------------
create or replace function private.cycle_reward(p_focus_minutes integer, p_break_minutes integer, p_pos double precision)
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
    'xp',                 v_minutes,
    'worms',              v_minutes * v_mult
  );
end;
$$;

create or replace function private.cycle_json(c public.focus_cycles)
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
                       'xp',                 c.xp,
                       'worms',              coalesce(c.worms, 0)) end
  );
$$;

create or replace function private.finish_cycle(p_id bigint)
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
      xp = (r ->> 'xp')::integer,
      worms = (r ->> 'worms')::integer
  where id = c.id;
end;
$$;

create or replace function private.claim_cycle(p_id bigint)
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
      total_focus_minutes = total_focus_minutes + c.minutes,
      bait = bait + coalesce(c.worms, 0)
  where id = c.user_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Is this player in a focus session (running or paused)? p_ahead looks a few
-- seconds ahead, so a break that is just ending already counts as focus.
-- -----------------------------------------------------------------------------
create function private.in_focus(p_uid uuid, p_ahead double precision default 0)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c   public.focus_cycles;
  f   double precision;
  b   double precision;
  pos double precision;
begin
  select * into c from public.focus_cycles
  where user_id = p_uid and claimed_at is null and ended_at is null;
  if not found then
    return false;
  end if;
  f := c.focus_minutes * 60;
  b := c.break_minutes * 60;
  pos := private.cycle_position(c);
  if c.paused_at is null then
    pos := pos + p_ahead;
  end if;
  if pos >= 3 * f + 2 * b then
    return false;                                   -- over, waiting for CLAIM
  end if;
  return (pos - floor(pos / (f + b)) * (f + b)) < f; -- inside a focus part
end;
$$;

-- -----------------------------------------------------------------------------
-- CAST: now costs a worm, and not allowed while focusing.
-- -----------------------------------------------------------------------------
create or replace function public.cast_line()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_rod    text := 'branch_rod';  -- the only rod for now
  s        public.fishing_settings;
  v_total  numeric;
  v_roll   numeric;
  v_tier   public.fish_tiers;
  r        record;
  v_fish   public.fish;
  v_weight numeric(6, 2);
  v_pos    numeric;
  v_size   text := '';
  v_shiny  boolean := false;
  v_price  integer;
  v_bite   numeric;
  v_bait   integer;
begin
  if v_uid is null then
    raise exception 'Not logged in';
  end if;
  if private.in_focus(v_uid) then
    raise exception 'You are focusing! Fish on your break.';
  end if;

  select * into s from public.fishing_settings limit 1;

  -- Roll a tier (only tiers that have fish in them).
  select sum(o.chance) into v_total
  from public.rod_odds o
  where o.rod_id = v_rod
    and exists (select 1 from public.fish f where f.tier = o.tier and f.active);
  if v_total is null then
    raise exception 'Nothing is biting today.';
  end if;

  -- One worm per cast.
  update public.profiles set bait = bait - 1
  where id = v_uid and bait > 0
  returning bait into v_bait;
  if not found then
    raise exception 'Out of bait.';
  end if;

  v_roll := random() * v_total;
  for r in
    select o.tier, o.chance
    from public.rod_odds o join public.fish_tiers t on t.id = o.tier
    where o.rod_id = v_rod
      and exists (select 1 from public.fish f where f.tier = o.tier and f.active)
    order by t.sort_order
  loop
    select * into v_tier from public.fish_tiers where id = r.tier;
    v_roll := v_roll - r.chance;
    exit when v_roll < 0;
  end loop;

  -- A random fish of that tier.
  select * into v_fish from public.fish
  where tier = v_tier.id and active
  order by random()
  limit 1;

  if v_fish.min_weight is not null then
    v_weight := round(v_fish.min_weight + (v_fish.max_weight - v_fish.min_weight)
                      * power(random(), s.weight_curve)::numeric, 2);
    if v_fish.max_weight > v_fish.min_weight then
      v_pos := (v_weight - v_fish.min_weight) / (v_fish.max_weight - v_fish.min_weight);
      if v_pos >= s.huge_at then
        v_size := 'huge';
      elsif v_pos <= s.tiny_at then
        v_size := 'tiny';
      end if;
    end if;
    v_shiny := random() < s.shiny_chance;   -- fish only, never trash
  end if;

  v_price := round(v_tier.base_price + coalesce(v_weight, 0) * v_tier.price_per_lb)::integer;
  if v_shiny then
    v_price := v_price * s.shiny_multiplier;
  end if;

  v_bite := s.min_bite_seconds + random() * greatest(s.max_bite_seconds - s.min_bite_seconds, 0);

  insert into public.fishing_casts (user_id, rod_id, fish_id, weight, size, shiny, price, bite_at)
  values (v_uid, v_rod, v_fish.id, v_weight, v_size, v_shiny, v_price,
          now() + make_interval(secs => v_bite::double precision))
  on conflict (user_id) do update set
    rod_id = excluded.rod_id, fish_id = excluded.fish_id, weight = excluded.weight,
    size = excluded.size, shiny = excluded.shiny, price = excluded.price,
    cast_at = excluded.cast_at, bite_at = excluded.bite_at;

  return jsonb_build_object('bite_ms', round(v_bite * 1000), 'tier', v_tier.id, 'bait', v_bait);
end;
$$;

-- -----------------------------------------------------------------------------
-- REEL IN without a fish. The worm comes back if nothing had bitten yet
-- (REEL too early / left the page while waiting), or if focus time started
-- (the break ended while fishing).
-- -----------------------------------------------------------------------------
drop function public.reel_in();

create function public.reel_in()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  c        public.fishing_casts;
  v_refund boolean := false;
  v_bait   integer;
begin
  if v_uid is null then
    raise exception 'Not logged in';
  end if;

  delete from public.fishing_casts where user_id = v_uid returning * into c;
  if found then
    v_refund := now() < c.bite_at or private.in_focus(v_uid, 5);
  end if;

  if v_refund then
    update public.profiles set bait = bait + 1 where id = v_uid returning bait into v_bait;
  else
    select bait into v_bait from public.profiles where id = v_uid;
  end if;
  return jsonb_build_object('refunded', v_refund, 'bait', v_bait);
end;
$$;

-- -----------------------------------------------------------------------------
-- BUY BAIT: p_pack = false -> 1 worm, true -> a pack.
-- -----------------------------------------------------------------------------
create function public.buy_bait(p_pack boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  s       public.fishing_settings;
  v_count integer;
  v_price integer;
  p       public.profiles;
begin
  if v_uid is null then
    raise exception 'Not logged in';
  end if;
  select * into s from public.fishing_settings limit 1;
  if coalesce(p_pack, false) then
    v_count := s.bait_pack_size;
    v_price := s.bait_pack_price;
  else
    v_count := 1;
    v_price := s.bait_price;
  end if;

  update public.profiles
  set coins = coins - v_price, bait = bait + v_count
  where id = v_uid and coins >= v_price
  returning * into p;
  if not found then
    raise exception 'Not enough MeowCoins.';
  end if;
  return jsonb_build_object('bait', p.bait, 'coins', p.coins, 'bought', v_count);
end;
$$;

revoke execute on function private.in_focus(uuid, double precision) from public, anon, authenticated;
revoke execute on function public.reel_in()       from public, anon;
revoke execute on function public.buy_bait(boolean) from public, anon;
grant execute on function public.reel_in()        to authenticated;
grant execute on function public.buy_bait(boolean) to authenticated;
