-- =============================================================================
-- MeowDoro: migration 008
--   1. Fix "infinite recursion detected in policy for relation todos".
--   2. Perfect catch: x2 XP and x1.5 coins when the fish never left the zone.
--   3. Lock fish so they can't be sold.
-- Run once in the Supabase SQL Editor, after 007.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. TO-DO LIMIT
-- The insert policy counted the player's todos by reading public.todos, which
-- runs the todos policies again -> infinite recursion. The 100-task limit is
-- now a trigger that counts without going through the policies.
-- -----------------------------------------------------------------------------
drop policy if exists "Players can add todos (max 100)" on public.todos;
create policy "Players can add their own todos"
  on public.todos for insert to authenticated
  with check (user_id = (select auth.uid()));

create function private.todos_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.todos where user_id = new.user_id) >= 100 then
    raise exception 'Your list is full (100 tasks).' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke execute on function private.todos_limit() from public, anon, authenticated;

create trigger todos_limit
  before insert on public.todos
  for each row execute function private.todos_limit();

-- -----------------------------------------------------------------------------
-- 2 + 3. New columns and settings
-- -----------------------------------------------------------------------------
alter table public.caught_fish
  add column perfect boolean not null default false,
  add column locked  boolean not null default false;

alter table public.fishing_settings
  add column perfect_xp_multiplier   numeric not null default 2   check (perfect_xp_multiplier >= 1),
  add column perfect_coin_multiplier numeric not null default 1.5 check (perfect_coin_multiplier >= 1);

-- -----------------------------------------------------------------------------
-- 2. LAND, now with the perfect-catch flag from the minigame.
-- -----------------------------------------------------------------------------
drop function public.land_fish();

create function public.land_fish(p_perfect boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  s         public.fishing_settings;
  c         public.fishing_casts;
  v_fish    public.fish;
  v_xp      integer;
  v_price   integer;
  v_id      bigint;
  v_old     public.fish_records;
  v_new     boolean;
  v_record  boolean;
begin
  if v_uid is null then
    raise exception 'Not logged in';
  end if;

  select * into c from public.fishing_casts where user_id = v_uid for update;
  if not found then
    raise exception 'Your line is not in the water.';
  end if;
  -- It has to have bitten, and the fight takes at least a moment.
  if now() < c.bite_at + interval '1 second' then
    raise exception 'Nothing has bitten yet.';
  end if;
  if now() > c.bite_at + interval '10 minutes' then
    delete from public.fishing_casts where user_id = v_uid;
    raise exception 'The fish got away.';
  end if;

  delete from public.fishing_casts where user_id = v_uid;

  select * into s from public.fishing_settings limit 1;
  select * into v_fish from public.fish where id = c.fish_id;
  select xp into v_xp from public.fish_tiers where id = v_fish.tier;

  p_perfect := coalesce(p_perfect, false);
  v_price := c.price;
  if p_perfect then
    v_xp    := round(v_xp * s.perfect_xp_multiplier)::integer;
    v_price := round(v_price * s.perfect_coin_multiplier)::integer;
  end if;

  insert into public.caught_fish (user_id, fish_id, weight, size, shiny, price, perfect)
  values (v_uid, c.fish_id, c.weight, c.size, c.shiny, v_price, p_perfect)
  returning id into v_id;

  select * into v_old from public.fish_records where user_id = v_uid and fish_id = c.fish_id;
  v_new := not found;
  v_record := not v_new and c.weight is not null
              and (v_old.best_weight is null or c.weight > v_old.best_weight);

  insert into public.fish_records (user_id, fish_id, caught, shiny_caught, best_weight)
  values (v_uid, c.fish_id, 1, case when c.shiny then 1 else 0 end, c.weight)
  on conflict (user_id, fish_id) do update set
    caught       = public.fish_records.caught + 1,
    shiny_caught = public.fish_records.shiny_caught + excluded.shiny_caught,
    best_weight  = greatest(public.fish_records.best_weight, excluded.best_weight);

  if v_xp > 0 then
    update public.profiles set total_xp = total_xp + v_xp where id = v_uid;
  end if;

  return jsonb_build_object(
    'id',         v_id,
    'fish_id',    c.fish_id,
    'weight',     c.weight,
    'size',       c.size,
    'shiny',      c.shiny,
    'price',      v_price,
    'xp',         v_xp,
    'perfect',    p_perfect,
    'new_fish',   v_new,
    'new_record', v_record
  );
end;
$$;

revoke execute on function public.land_fish(boolean) from public, anon;
grant execute on function public.land_fish(boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. LOCK: locked fish are never sold (not by SELL, not by SELL ALL).
-- -----------------------------------------------------------------------------
create function public.set_fish_locked(p_id bigint, p_locked boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;
  update public.caught_fish set locked = coalesce(p_locked, false)
  where id = p_id and user_id = auth.uid();
  if not found then
    raise exception 'That fish is not in your bucket.';
  end if;
end;
$$;

revoke execute on function public.set_fish_locked(bigint, boolean) from public, anon;
grant execute on function public.set_fish_locked(bigint, boolean) to authenticated;

create or replace function private.sell_caught(p_uid uuid, p_ids bigint[], p_keep_shiny boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_coins integer;
  v_total integer;
begin
  -- Lock the player's row so a double click can't sell twice.
  perform 1 from public.profiles where id = p_uid for update;

  with sold as (
    delete from public.caught_fish
    where user_id = p_uid
      and (p_ids is null or id = any (p_ids))
      and not locked
      and not (p_keep_shiny and shiny)
    returning price
  )
  select count(*), coalesce(sum(price), 0) into v_count, v_coins from sold;

  update public.profiles set coins = coins + v_coins where id = p_uid
  returning coins into v_total;

  return jsonb_build_object('sold', v_count, 'coins_earned', v_coins, 'coins', v_total);
end;
$$;
revoke execute on function private.sell_caught(uuid, bigint[], boolean) from public, anon, authenticated;
