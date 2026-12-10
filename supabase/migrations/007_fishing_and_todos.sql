-- =============================================================================
-- 007: Fishing minigame (freshwater river, Branch Rod), fish selling,
--      fish diary records, and the to-do list.
-- Run once in Supabase: SQL Editor -> New query -> Run.
--
-- How a catch works (the server decides everything that matters):
--   cast_line()   rolls the catch now (tier -> fish -> weight -> shiny) and
--                 when it bites. Only the bite delay and the tier (for the
--                 minigame difficulty) go back to the player.
--   land_fish()   the player won the minigame: the fish goes into their
--                 bucket, XP is added and the diary is updated.
--   sell_fish() / sell_all_fish()   turn fish into MeowCoins.
--
-- Tuning without code changes (Table Editor):
--   fish_tiers        base price, price per lb, XP per tier
--   fish              names, weights (lbs)
--   rod_odds          chance (%) of each tier per rod
--   fishing_settings  shiny chance + multiplier, HUGE/TINY cut-offs,
--                     weight curve, bite delay
--
-- Prices (must match src/core/fishing.ts):
--   price = round(base price + weight x price per lb), x10 if shiny
--   weight = min + (max - min) x random()^1.5   (most catches are small-mid)
--   HUGE = top 10% of the fish's weight range, TINY = bottom 10%
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. CATALOG: tiers, fish, rods, odds, settings (public, read-only).
-- -----------------------------------------------------------------------------
create table public.fish_tiers (
  id           text primary key check (id in ('trash', 'common', 'rare', 'ultra', 'epic', 'legendary')),
  label        text not null,
  sort_order   integer not null,
  base_price   integer not null check (base_price >= 0),
  price_per_lb numeric not null check (price_per_lb >= 0),
  xp           integer not null check (xp >= 0)
);

insert into public.fish_tiers (id, label, sort_order, base_price, price_per_lb, xp) values
  ('trash',     'Trash',      0,  0, 0,    0),
  ('common',    'Common',    10,  1, 1.0,  1),
  ('rare',      'Rare',      20,  6, 1.5,  2),
  ('ultra',     'Ultra',     30, 18, 2.0,  5),
  ('epic',      'Epic',      40, 32, 2.0, 10),
  ('legendary', 'Legendary', 50, 65, 2.5, 25);

create table public.fish (
  id         text primary key,
  tier       text not null references public.fish_tiers (id),
  name       text not null,
  sprite     text not null,                       -- path under public/sprites/
  location   text not null default 'freshwater_river',
  min_weight numeric(6, 2),                       -- lbs; null for trash
  max_weight numeric(6, 2),
  sort_order integer not null,
  active     boolean not null default true,
  check ((tier = 'trash') = (min_weight is null)),
  check ((min_weight is null) = (max_weight is null)),
  check (min_weight is null or (min_weight > 0 and max_weight >= min_weight))
);

insert into public.fish (id, tier, name, sprite, min_weight, max_weight, sort_order) values
  -- Common
  ('tadpole',          'common',    'Tadpole',          'fishing/Fresh_Water_Fishes/Tadpole.png',           0.10,  0.40, 110),
  ('silverjaw_minnow', 'common',    'Silverjaw Minnow', 'fishing/Fresh_Water_Fishes/Silverjaw_Minnow.png',  0.15,  0.50, 120),
  ('goby',             'common',    'Goby',             'fishing/Fresh_Water_Fishes/Goby.png',              0.20,  0.70, 130),
  ('mussels',          'common',    'Mussels',          'fishing/Fresh_Water_Fishes/Mussels.png',           0.30,  0.90, 140),
  ('bluegill',         'common',    'Bluegill',         'fishing/Fresh_Water_Fishes/Bluegill.png',          0.50,  1.60, 150),
  ('yellow_perch',     'common',    'Yellow Perch',     'fishing/Fresh_Water_Fishes/Yellow_Perch.png',      0.75,  2.20, 160),
  ('bream',            'common',    'Bream',            'fishing/Fresh_Water_Fishes/bream.png',             1.20,  3.00, 170),
  ('common_carp',      'common',    'Common Carp',      'fishing/Fresh_Water_Fishes/Common_Carp.png',       1.80,  4.00, 180),
  ('gold_fish',        'common',    'Gold Fish',        'fishing/Fresh_Water_Fishes/Gold_Fish.png',         0.40,  1.20, 190),
  -- Rare
  ('large_mouth_bass', 'rare',      'Large Mouth Bass', 'fishing/Fresh_Water_Fishes/Large_Mouth_Bass.png',  2.00,  5.00, 210),
  ('rainbow_trout',    'rare',      'Rainbow Trout',    'fishing/Fresh_Water_Fishes/Rainbow_Trout.png',     1.50,  4.00, 220),
  ('sockeye_salmon',   'rare',      'Sockeye Salmon',   'fishing/Fresh_Water_Fishes/Sockeye_Salmon.png',    3.00,  7.00, 230),
  ('catfish',          'rare',      'Catfish',          'fishing/Fresh_Water_Fishes/Catfish.png',           2.50,  6.00, 240),
  ('neon_tetra',       'rare',      'Neon Tetra',       'fishing/Fresh_Water_Fishes/Neon_Tetra.png',        0.60,  1.50, 250),
  ('guppy',            'rare',      'Guppy',            'fishing/Fresh_Water_Fishes/Guppy.png',             0.50,  1.30, 260),
  -- Ultra
  ('walleye',          'ultra',     'Walleye',          'fishing/Fresh_Water_Fishes/Walleye.png',           3.00,  6.50, 310),
  ('angelfish',        'ultra',     'Angelfish',        'fishing/Fresh_Water_Fishes/Angelfish.png',         1.50,  3.50, 320),
  ('northern_pike',    'ultra',     'Northern Pike',    'fishing/Fresh_Water_Fishes/Northern_Pike.png',     5.00, 10.00, 330),
  -- Epic
  ('longnose_gar',     'epic',      'Longnose Gar',     'fishing/Fresh_Water_Fishes/LongNose_Gar.png',     11.00, 18.00, 410),
  ('arowana',          'epic',      'Arowana',          'fishing/Fresh_Water_Fishes/Arowana.png',           8.00, 14.00, 420),
  -- Legendary
  ('princess_purrl',   'legendary', 'Princess Purrl',   'fishing/Fresh_Water_Fishes/Princess_Purrl.png',   20.00, 40.00, 510),
  -- Trash (no weight, sells for 0)
  ('empty_can',        'trash',     'Empty Can',        'fishing/Fishing_Trash/Empty_Can.png',              null,  null, 910),
  ('sea_weed',         'trash',     'Sea Weed',         'fishing/Fishing_Trash/Seaweed.png',                null,  null, 920),
  ('stinky_boots',     'trash',     'Stinky Boots',     'fishing/Fishing_Trash/Stinky_Boots.png',           null,  null, 930);

create table public.rods (
  id         text primary key,
  name       text not null,
  sprite     text not null,
  sort_order integer not null
);

insert into public.rods (id, name, sprite, sort_order) values
  ('branch_rod', 'Branch Rod', 'fishing/branch_rod_64x64.png', 1);

create table public.rod_odds (
  rod_id text not null references public.rods (id) on delete cascade,
  tier   text not null references public.fish_tiers (id),
  chance numeric not null check (chance > 0),   -- percent
  primary key (rod_id, tier)
);

insert into public.rod_odds (rod_id, tier, chance) values
  ('branch_rod', 'trash',     15),
  ('branch_rod', 'common',    54),
  ('branch_rod', 'rare',      21),
  ('branch_rod', 'ultra',      7),
  ('branch_rod', 'epic',       2.5),
  ('branch_rod', 'legendary',  0.5);

-- One row of global fishing settings.
create table public.fishing_settings (
  id               boolean primary key default true check (id),
  shiny_chance     numeric not null default 0.001 check (shiny_chance between 0 and 1),
  shiny_multiplier integer not null default 10 check (shiny_multiplier >= 1),
  huge_at          numeric not null default 0.9 check (huge_at between 0 and 1),
  tiny_at          numeric not null default 0.1 check (tiny_at between 0 and 1),
  weight_curve     numeric not null default 1.5 check (weight_curve > 0),
  min_bite_seconds numeric not null default 3 check (min_bite_seconds >= 1),
  max_bite_seconds numeric not null default 10
);
insert into public.fishing_settings default values;

-- -----------------------------------------------------------------------------
-- 2. PLAYER DATA: the line in the water, the bucket, the diary.
-- -----------------------------------------------------------------------------

-- The cast that's in the water (max one per player). Hidden from players:
-- it already knows which fish will bite.
create table public.fishing_casts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  rod_id  text not null references public.rods (id),
  fish_id text not null references public.fish (id),
  weight  numeric(6, 2),
  size    text not null default '',
  shiny   boolean not null default false,
  price   integer not null,
  cast_at timestamptz not null default now(),
  bite_at timestamptz not null
);

-- Fish waiting to be sold (sold fish are deleted; the diary keeps the stats).
create table public.caught_fish (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  fish_id   text not null references public.fish (id),
  weight    numeric(6, 2),
  size      text not null default '' check (size in ('', 'tiny', 'huge')),
  shiny     boolean not null default false,
  price     integer not null check (price >= 0),
  caught_at timestamptz not null default now()
);
create index caught_fish_user_idx on public.caught_fish (user_id, caught_at desc);

-- Fish diary: one row per species the player has caught.
create table public.fish_records (
  user_id         uuid not null references public.profiles (id) on delete cascade,
  fish_id         text not null references public.fish (id),
  caught          integer not null default 0,
  shiny_caught    integer not null default 0,
  best_weight     numeric(6, 2),
  first_caught_at timestamptz not null default now(),
  primary key (user_id, fish_id)
);

-- ---- Access ----------------------------------------------------------------
alter table public.fish_tiers       enable row level security;
alter table public.fish             enable row level security;
alter table public.rods             enable row level security;
alter table public.rod_odds         enable row level security;
alter table public.fishing_settings enable row level security;
alter table public.fishing_casts    enable row level security;
alter table public.caught_fish      enable row level security;
alter table public.fish_records     enable row level security;

create policy "Anyone can read fish tiers"       on public.fish_tiers       for select to anon, authenticated using (true);
create policy "Anyone can read fish"             on public.fish             for select to anon, authenticated using (true);
create policy "Anyone can read rods"             on public.rods             for select to anon, authenticated using (true);
create policy "Anyone can read rod odds"         on public.rod_odds         for select to anon, authenticated using (true);
create policy "Anyone can read fishing settings" on public.fishing_settings for select to anon, authenticated using (true);
create policy "Players can read their own fish"
  on public.caught_fish for select to authenticated using (user_id = (select auth.uid()));
create policy "Players can read their own fish records"
  on public.fish_records for select to authenticated using (user_id = (select auth.uid()));
-- fishing_casts: no policy on purpose (server only).

grant select on public.fish_tiers, public.fish, public.rods, public.rod_odds, public.fishing_settings
  to anon, authenticated;
grant select on public.caught_fish, public.fish_records to authenticated;
revoke insert, update, delete, truncate
  on public.fish_tiers, public.fish, public.rods, public.rod_odds, public.fishing_settings,
     public.fishing_casts, public.caught_fish, public.fish_records
  from anon, authenticated;
revoke all on public.fishing_casts from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. CAST: roll the catch and the bite time.
-- -----------------------------------------------------------------------------
create function public.cast_line()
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
begin
  if v_uid is null then
    raise exception 'Not logged in';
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

  return jsonb_build_object('bite_ms', round(v_bite * 1000), 'tier', v_tier.id);
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. LAND: the minigame was won. Bucket + XP + diary.
-- -----------------------------------------------------------------------------
create function public.land_fish()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  c         public.fishing_casts;
  v_fish    public.fish;
  v_xp      integer;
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

  select * into v_fish from public.fish where id = c.fish_id;
  select xp into v_xp from public.fish_tiers where id = v_fish.tier;

  insert into public.caught_fish (user_id, fish_id, weight, size, shiny, price)
  values (v_uid, c.fish_id, c.weight, c.size, c.shiny, c.price)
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
    'price',      c.price,
    'xp',         v_xp,
    'new_fish',   v_new,
    'new_record', v_record
  );
end;
$$;

-- Reel in without a fish (missed it / gave up): just clears the line.
create function public.reel_in()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.fishing_casts where user_id = auth.uid();
$$;

-- -----------------------------------------------------------------------------
-- 5. SELL: chosen fish, or everything except shinies.
-- -----------------------------------------------------------------------------
create function private.sell_caught(p_uid uuid, p_ids bigint[], p_keep_shiny boolean)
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
      and not (p_keep_shiny and shiny)
    returning price
  )
  select count(*), coalesce(sum(price), 0) into v_count, v_coins from sold;

  update public.profiles set coins = coins + v_coins where id = p_uid
  returning coins into v_total;

  return jsonb_build_object('sold', v_count, 'coins_earned', v_coins, 'coins', v_total);
end;
$$;

create function public.sell_fish(p_ids bigint[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;
  if p_ids is null or cardinality(p_ids) = 0 then
    raise exception 'Pick something to sell.';
  end if;
  return private.sell_caught(auth.uid(), p_ids, false);
end;
$$;

create function public.sell_all_fish()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;
  return private.sell_caught(auth.uid(), null, true);  -- shinies are kept
end;
$$;

revoke execute on function private.sell_caught(uuid, bigint[], boolean) from public, anon, authenticated;
revoke execute on function public.cast_line()           from public, anon;
revoke execute on function public.land_fish()           from public, anon;
revoke execute on function public.reel_in()             from public, anon;
revoke execute on function public.sell_fish(bigint[])   from public, anon;
revoke execute on function public.sell_all_fish()       from public, anon;
grant execute on function public.cast_line()         to authenticated;
grant execute on function public.land_fish()         to authenticated;
grant execute on function public.reel_in()           to authenticated;
grant execute on function public.sell_fish(bigint[]) to authenticated;
grant execute on function public.sell_all_fish()     to authenticated;

-- -----------------------------------------------------------------------------
-- 6. TO-DO LIST: plain rows the player edits directly (no rewards involved).
-- -----------------------------------------------------------------------------
create table public.todos (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  text       text not null check (char_length(btrim(text)) between 1 and 120),
  done       boolean not null default false,
  created_at timestamptz not null default now()
);
create index todos_user_idx on public.todos (user_id, created_at);

alter table public.todos enable row level security;

create policy "Players can read their own todos"
  on public.todos for select to authenticated using (user_id = (select auth.uid()));
create policy "Players can add todos (max 100)"
  on public.todos for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select count(*) from public.todos t where t.user_id = (select auth.uid())) < 100
  );
create policy "Players can update their own todos"
  on public.todos for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Players can delete their own todos"
  on public.todos for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.todos from anon;
grant select, insert, delete on public.todos to authenticated;
grant update (text, done) on public.todos to authenticated;
