-- =============================================================================
-- 005: Clock skins + XP bar skins
--  * Two new item types: 'clock' (100 coins) and 'xp_bar' (120 coins).
--  * Bought once in the shop, owned forever.
--  * Equipped via the existing equipped table / equip_cosmetic function.
--    No row equipped = the base clock / base XP bar every player has.
-- Run once in the Supabase SQL Editor.
-- =============================================================================

-- 1. New item categories ------------------------------------------------------
alter table public.items drop constraint items_category_check;
alter table public.items add constraint items_category_check
  check (category in ('breed', 'box', 'hat', 'eyes', 'face', 'neck', 'body', 'wings',
                      'clock', 'xp_bar', 'background', 'title'));

-- 2. New equip slots ----------------------------------------------------------
alter table public.equipped drop constraint equipped_slot_check;
alter table public.equipped add constraint equipped_slot_check
  check (slot in ('hat', 'eyes', 'face', 'neck', 'body', 'wings', 'clock', 'xp_bar'));

-- 3. The skins (prices are editable in the Table Editor) ----------------------
insert into public.items (id, category, name, sprite, shop_price, sort_order) values
  ('clock_ancient_stone', 'clock', 'Ancient Stone Clock', 'clocks/ancient_stone.png', 100, 300),
  ('clock_forest',        'clock', 'Forest Clock',        'clocks/forest.png',        100, 301),
  ('clock_celestial',     'clock', 'Celestial Clock',     'clocks/celestial.png',     100, 302),
  ('clock_golden',        'clock', 'Golden Stop Watch',   'clocks/golden.png',        100, 303),
  ('clock_steampunk',     'clock', 'Steam Punk Clock',    'clocks/steampunk.png',     100, 304),
  ('xpbar_ancient_stone', 'xp_bar', 'Ancient Stone XP Bar', 'xp-bars/ancient_stone-frame.png', 120, 310),
  ('xpbar_forest',        'xp_bar', 'Forest XP Bar',        'xp-bars/forest-frame.png',        120, 311),
  ('xpbar_celestial',     'xp_bar', 'Celestial XP Bar',     'xp-bars/celestial-frame.png',     120, 312),
  ('xpbar_golden',        'xp_bar', 'Golden XP Bar',        'xp-bars/golden-frame.png',        120, 313),
  ('xpbar_steampunk',     'xp_bar', 'Steam Punk XP Bar',    'xp-bars/steampunk-frame.png',     120, 314);

-- 4. BUY: breeds, clocks and XP bars can only be bought once -----------------
create or replace function public.buy_shop_item(p_item_id text, p_quantity integer default 1)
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

  if v_item.category in ('breed', 'clock', 'xp_bar') then
    if p_quantity <> 1 then
      raise exception 'This item can only be bought once.';
    end if;
    if exists (select 1 from public.inventory where user_id = v_uid and item_id = v_item.id) then
      raise exception 'You already own this item.';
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

-- 5. EQUIP: same rules as cosmetics, now also for clock / xp_bar --------------
create or replace function public.equip_cosmetic(p_slot text, p_item_id text, p_effect text default '')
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
  if p_slot is null or p_slot not in ('hat', 'eyes', 'face', 'neck', 'body', 'wings', 'clock', 'xp_bar') then
    raise exception 'Unknown item type.';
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

-- create or replace keeps existing grants; repeat the revokes to be safe.
revoke execute on function public.buy_shop_item(text, integer) from public, anon;
revoke execute on function public.equip_cosmetic(text, text, text) from public, anon;
grant execute on function public.buy_shop_item(text, integer) to authenticated;
grant execute on function public.equip_cosmetic(text, text, text) to authenticated;
