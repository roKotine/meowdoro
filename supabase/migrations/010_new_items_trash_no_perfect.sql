-- =============================================================================
-- MeowDoro: migration 010
--   1. NEW tag in the inventory: an item stays "new" until it's equipped once.
--   2. Trash can't be a perfect catch.
-- Run once in the Supabase SQL Editor, after 009.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. NEW items
-- -----------------------------------------------------------------------------
alter table public.inventory
  add column equipped_once boolean not null default false;

-- Everything owned before today isn't "new".
update public.inventory set equipped_once = true;

-- Equipping something (any slot) marks it as seen.
create function private.mark_equipped_once()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.inventory
  set equipped_once = true
  where user_id = new.user_id and item_id = new.item_id and effect = new.effect
    and not equipped_once;
  return new;
end;
$$;
revoke execute on function private.mark_equipped_once() from public, anon, authenticated;

create trigger equipped_mark_once
  after insert or update on public.equipped
  for each row execute function private.mark_equipped_once();

-- -----------------------------------------------------------------------------
-- 2. LAND: no perfect catch for trash.
-- -----------------------------------------------------------------------------
create or replace function public.land_fish(p_perfect boolean default false)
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

  -- Trash can never be a perfect catch.
  p_perfect := coalesce(p_perfect, false) and v_fish.tier <> 'trash';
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
