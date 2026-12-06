-- =============================================================================
-- MeowDoro - Gacha boxes, cosmetics, inventory tab, equipping per type.
-- Run once in Supabase: SQL Editor -> New query -> Run.
--
-- Tuning without code changes (Table Editor):
--   items      -> names, prices (box price = shop_price)
--   rarities   -> duplicate coin values
--   box_odds   -> chance (%) of each rarity per box
--   boxes      -> unusual_chance (0.001 = 0.1%)
--   box_drops  -> which items are in which box
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. New item categories: 6 cosmetic types + boxes.
-- -----------------------------------------------------------------------------
alter table public.items drop constraint items_category_check;
alter table public.items add constraint items_category_check
  check (category in ('breed', 'box', 'hat', 'eyes', 'face', 'neck', 'body', 'wings', 'background', 'title'));

-- -----------------------------------------------------------------------------
-- 2. RARITIES + what a (non-Unusual) duplicate converts into.
-- -----------------------------------------------------------------------------
create table public.rarities (
  id              text primary key,
  label           text not null,
  sort_order      integer not null,
  duplicate_coins integer not null check (duplicate_coins >= 0)
);

insert into public.rarities (id, label, sort_order, duplicate_coins) values
  ('common',    'Common',    10,  5),
  ('rare',      'Rare',      20, 10),
  ('ultra',     'Ultra',     30, 20),
  ('epic',      'Epic',      40, 30),
  ('legendary', 'Legendary', 50, 60);

-- -----------------------------------------------------------------------------
-- 3. BOXES, their odds and their contents.
-- -----------------------------------------------------------------------------
create table public.boxes (
  item_id        text primary key references public.items (id),
  open_sprite    text not null,
  unusual_chance numeric not null default 0.001 check (unusual_chance between 0 and 1)
);

create table public.box_odds (
  box_id  text not null references public.boxes (item_id) on delete cascade,
  rarity  text not null references public.rarities (id),
  chance  numeric not null check (chance > 0),   -- percent
  primary key (box_id, rarity)
);

create table public.box_drops (
  box_id  text not null references public.boxes (item_id) on delete cascade,
  item_id text not null references public.items (id),
  primary key (box_id, item_id)
);

-- -----------------------------------------------------------------------------
-- 4. INVENTORY now tracks Unusual variants separately.
--    effect = ''            normal item
--    effect = 'flaming'     Unusual: Flaming
--    effect = 'shadow_ball' Unusual: Shadow Ball
-- -----------------------------------------------------------------------------
alter table public.inventory
  add column effect text not null default '' check (effect in ('', 'flaming', 'shadow_ball'));
alter table public.inventory drop constraint inventory_pkey;
alter table public.inventory add primary key (user_id, item_id, effect);

-- -----------------------------------------------------------------------------
-- 5. EQUIPPED cosmetics: one item per type.
-- -----------------------------------------------------------------------------
create table public.equipped (
  user_id uuid not null references public.profiles (id) on delete cascade,
  slot    text not null check (slot in ('hat', 'eyes', 'face', 'neck', 'body', 'wings')),
  item_id text not null references public.items (id),
  effect  text not null default '',
  primary key (user_id, slot)
);

-- -----------------------------------------------------------------------------
-- 6. LOG of every box opened (useful for checking odds / future pity system).
-- -----------------------------------------------------------------------------
create table public.box_openings (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  box_id          text not null references public.items (id),
  item_id         text not null references public.items (id),
  rarity          text not null,
  effect          text not null default '',
  duplicate_coins integer not null default 0,
  opened_at       timestamptz not null default now()
);

-- ---- Access: catalog-type tables readable by everyone, player tables own-only.
alter table public.rarities     enable row level security;
alter table public.boxes        enable row level security;
alter table public.box_odds     enable row level security;
alter table public.box_drops    enable row level security;
alter table public.equipped     enable row level security;
alter table public.box_openings enable row level security;

create policy "Anyone can read rarities"  on public.rarities  for select to anon, authenticated using (true);
create policy "Anyone can read boxes"     on public.boxes     for select to anon, authenticated using (true);
create policy "Anyone can read box odds"  on public.box_odds  for select to anon, authenticated using (true);
create policy "Anyone can read box drops" on public.box_drops for select to anon, authenticated using (true);
create policy "Players can read their own equipped items"
  on public.equipped for select to authenticated using (user_id = (select auth.uid()));
create policy "Players can read their own box openings"
  on public.box_openings for select to authenticated using (user_id = (select auth.uid()));

grant select on public.rarities, public.boxes, public.box_odds, public.box_drops to anon, authenticated;
grant select on public.equipped, public.box_openings to authenticated;
revoke insert, update, delete, truncate
  on public.rarities, public.boxes, public.box_odds, public.box_drops, public.equipped, public.box_openings
  from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. CATALOG: 23 cosmetics + Alpha Box #1 (50 MeowCoins).
-- -----------------------------------------------------------------------------
insert into public.items (id, category, name, rarity, sprite, sort_order) values
  -- Common
  ('hat_chef',                 'hat',   'Chef Hat',            'common',    'cosmetics/hat/chef.png',               110),
  ('hat_gamer_headphones',     'hat',   'Gamer Headphones',    'common',    'cosmetics/hat/gamer_headphones.png',   120),
  ('neck_red_bow_tie',         'neck',  'Red Bow Tie',         'common',    'cosmetics/neck/red_bow_tie.png',       130),
  ('body_gamer_tee',           'body',  'Gamer Tee',           'common',    'cosmetics/body/gamer_tee.png',         140),
  ('body_red_striped_sweater', 'body',  'Red-Striped Sweater', 'common',    'cosmetics/body/red_striped_sweater.png', 150),
  ('face_rosy_cheeks',         'face',  'Rosy Cheeks',         'common',    'cosmetics/face/rosy_cheeks.png',       160),
  ('face_mustache',            'face',  'Mustache',            'common',    'cosmetics/face/mustache.png',          170),
  ('eyes_nerd_glasses',        'eyes',  'Nerd Glasses',        'common',    'cosmetics/eyes/nerd_glasses.png',      180),
  ('neck_bell',                'neck',  'Neck Bell',           'common',    'cosmetics/neck/bell.png',              190),
  -- Rare
  ('body_classic_overalls',    'body',  'Classic Overalls',    'rare',      'cosmetics/body/classic_overalls.png',  210),
  ('neck_red_scarf',           'neck',  'Red Scarf',           'rare',      'cosmetics/neck/red_scarf.png',         220),
  ('wings_angel',              'wings', 'Angel Wings',         'rare',      'cosmetics/wings/angel.png',            230),
  ('hat_mushroom',             'hat',   'Mushroom Hat',        'rare',      'cosmetics/hat/mushroom.png',           240),
  ('eyes_cool_glasses',        'eyes',  'Cool Glasses',        'rare',      'cosmetics/eyes/cool_glasses.png',      250),
  ('eyes_love_glasses',        'eyes',  'Love Glasses',        'rare',      'cosmetics/eyes/love_glasses.png',      260),
  -- Ultra
  ('body_shelbys_vest',        'body',  'Shelby''s Vest',      'ultra',     'cosmetics/body/shelbys_vest.png',      310),
  ('eyes_monocle',             'eyes',  'Monocle',             'ultra',     'cosmetics/eyes/monocle.png',           320),
  ('hat_witch',                'hat',   'Witch Hat',           'ultra',     'cosmetics/hat/witch.png',              330),
  ('wings_emerald',            'wings', 'Emerald Wings',       'ultra',     'cosmetics/wings/emerald.png',          340),
  -- Epic
  ('hat_angel_holo',           'hat',   'Angel Holo',          'epic',      'cosmetics/hat/angel_holo.png',         410),
  ('wings_steampunk',          'wings', 'SteamPunk Wings',     'epic',      'cosmetics/wings/steampunk.png',        420),
  ('hat_captains_sparrow',     'hat',   'Captain''s Sparrow Hat', 'epic',   'cosmetics/hat/captains_sparrow.png',   430),
  -- Legendary
  ('wings_demon',              'wings', 'Demon Wings',         'legendary', 'cosmetics/wings/demon.png',            510);

insert into public.items (id, category, name, sprite, shop_price, sort_order) values
  ('box_alpha_1', 'box', 'Alpha Box #1', 'boxes/alpha_1_closed.png', 50, 1);

insert into public.boxes (item_id, open_sprite, unusual_chance) values
  ('box_alpha_1', 'boxes/alpha_1_open.png', 0.001);

-- Odds (%). The design doc's 0.2% Unusual tier was folded into Common;
-- Unusual is instead a separate 0.1% roll on every opened item.
insert into public.box_odds (box_id, rarity, chance) values
  ('box_alpha_1', 'common',    65.2),
  ('box_alpha_1', 'rare',      20),
  ('box_alpha_1', 'ultra',     10),
  ('box_alpha_1', 'epic',       3),
  ('box_alpha_1', 'legendary',  1.8);

insert into public.box_drops (box_id, item_id)
select 'box_alpha_1', id from public.items
where category in ('hat', 'eyes', 'face', 'neck', 'body', 'wings');

-- -----------------------------------------------------------------------------
-- 8. BUY: now supports quantity (1-10). Breeds are always 1.
-- -----------------------------------------------------------------------------
drop function public.buy_shop_item(text);

create function public.buy_shop_item(p_item_id text, p_quantity integer default 1)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_item  public.items;
  v_coins integer;
  v_total integer;
begin
  if v_uid is null then
    raise exception 'Not logged in';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 10 then
    raise exception 'You can buy 1-10 at a time.';
  end if;

  select * into v_item from public.items
  where id = p_item_id and active and shop_price is not null;
  if not found then
    raise exception 'This item is not for sale.';
  end if;

  -- Lock the player's row so quick repeated clicks can't spend coins twice.
  select coins into v_coins from public.profiles where id = v_uid for update;

  if v_item.category = 'breed' then
    if p_quantity <> 1 then
      raise exception 'Breeds can only be bought once.';
    end if;
    if exists (select 1 from public.inventory where user_id = v_uid and item_id = v_item.id) then
      raise exception 'You already own this breed.';
    end if;
  end if;

  v_total := v_item.shop_price * p_quantity;
  if v_coins < v_total then
    raise exception 'Not enough MeowCoins.';
  end if;

  update public.profiles set coins = coins - v_total where id = v_uid;

  insert into public.inventory (user_id, item_id, effect, quantity)
  values (v_uid, v_item.id, '', p_quantity)
  on conflict (user_id, item_id, effect)
  do update set quantity = public.inventory.quantity + excluded.quantity;

  return jsonb_build_object('item_id', v_item.id, 'quantity', p_quantity, 'coins', v_coins - v_total);
end;
$$;

-- -----------------------------------------------------------------------------
-- 9. OPEN BOX: everything is rolled here on the server.
-- -----------------------------------------------------------------------------
create function public.open_box(p_box_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_box       public.boxes;
  v_left      integer;
  v_total     numeric;
  v_roll      numeric;
  v_rarity    text;
  r           record;
  v_item      public.items;
  v_effect    text := '';
  v_dup       boolean := false;
  v_dup_coins integer := 0;
begin
  if v_uid is null then
    raise exception 'Not logged in';
  end if;

  -- One open at a time per player (stops double-click races).
  perform 1 from public.profiles where id = v_uid for update;

  select * into v_box from public.boxes where item_id = p_box_id;
  if not found then
    raise exception 'That is not a box.';
  end if;

  select quantity into v_left from public.inventory
  where user_id = v_uid and item_id = p_box_id and effect = '';
  if not found or v_left < 1 then
    raise exception 'You have no boxes of that type to open.';
  end if;

  if v_left = 1 then
    delete from public.inventory where user_id = v_uid and item_id = p_box_id and effect = '';
  else
    update public.inventory set quantity = quantity - 1
    where user_id = v_uid and item_id = p_box_id and effect = '';
  end if;

  -- Roll a rarity (only rarities that actually have items in this box).
  select sum(o.chance) into v_total
  from public.box_odds o
  where o.box_id = p_box_id and exists (
    select 1 from public.box_drops d join public.items i on i.id = d.item_id
    where d.box_id = o.box_id and i.rarity = o.rarity and i.active
  );
  if v_total is null then
    raise exception 'This box is empty.';
  end if;

  v_roll := random() * v_total;
  for r in
    select o.rarity, o.chance
    from public.box_odds o join public.rarities ra on ra.id = o.rarity
    where o.box_id = p_box_id and exists (
      select 1 from public.box_drops d join public.items i on i.id = d.item_id
      where d.box_id = o.box_id and i.rarity = o.rarity and i.active
    )
    order by ra.sort_order
  loop
    v_rarity := r.rarity;
    v_roll := v_roll - r.chance;
    exit when v_roll < 0;
  end loop;

  -- Pick a random item of that rarity.
  select i.* into v_item
  from public.box_drops d join public.items i on i.id = d.item_id
  where d.box_id = p_box_id and i.rarity = v_rarity and i.active
  order by random()
  limit 1;

  -- 0.1% (by default) chance to be Unusual, with a random effect.
  if random() < v_box.unusual_chance then
    v_effect := (array['flaming', 'shadow_ball'])[1 + floor(random() * 2)::integer];
  end if;

  -- Normal duplicates convert to coins; Unusuals always stack.
  if v_effect = '' and exists (
    select 1 from public.inventory
    where user_id = v_uid and item_id = v_item.id and effect = ''
  ) then
    v_dup := true;
    select duplicate_coins into v_dup_coins from public.rarities where id = v_rarity;
    update public.profiles set coins = coins + v_dup_coins where id = v_uid;
  else
    insert into public.inventory (user_id, item_id, effect) values (v_uid, v_item.id, v_effect)
    on conflict (user_id, item_id, effect)
    do update set quantity = public.inventory.quantity + 1;
  end if;

  insert into public.box_openings (user_id, box_id, item_id, rarity, effect, duplicate_coins)
  values (v_uid, p_box_id, v_item.id, v_rarity, v_effect, v_dup_coins);

  return jsonb_build_object(
    'item_id',         v_item.id,
    'rarity',          v_rarity,
    'effect',          nullif(v_effect, ''),
    'duplicate',       v_dup,
    'duplicate_coins', v_dup_coins,
    'boxes_left',      v_left - 1
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 10. EQUIP COSMETIC: must own that exact item (+ effect). NULL item = unequip.
-- -----------------------------------------------------------------------------
create function public.equip_cosmetic(p_slot text, p_item_id text, p_effect text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_effect text := coalesce(p_effect, '');
begin
  if v_uid is null then
    raise exception 'Not logged in';
  end if;
  if p_slot is null or p_slot not in ('hat', 'eyes', 'face', 'neck', 'body', 'wings') then
    raise exception 'Unknown cosmetic type.';
  end if;

  if p_item_id is null then
    delete from public.equipped where user_id = v_uid and slot = p_slot;
    return jsonb_build_object('slot', p_slot, 'item_id', null);
  end if;

  if not exists (
    select 1
    from public.inventory inv join public.items it on it.id = inv.item_id
    where inv.user_id = v_uid and inv.item_id = p_item_id
      and inv.effect = v_effect and it.category = p_slot
  ) then
    raise exception 'You don''t own that item.';
  end if;

  insert into public.equipped (user_id, slot, item_id, effect)
  values (v_uid, p_slot, p_item_id, v_effect)
  on conflict (user_id, slot) do update set item_id = excluded.item_id, effect = excluded.effect;

  return jsonb_build_object('slot', p_slot, 'item_id', p_item_id, 'effect', nullif(v_effect, ''));
end;
$$;

revoke execute on function public.buy_shop_item(text, integer) from public, anon;
revoke execute on function public.open_box(text) from public, anon;
revoke execute on function public.equip_cosmetic(text, text, text) from public, anon;
grant execute on function public.buy_shop_item(text, integer) to authenticated;
grant execute on function public.open_box(text) to authenticated;
grant execute on function public.equip_cosmetic(text, text, text) to authenticated;
