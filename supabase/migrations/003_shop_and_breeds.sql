-- =============================================================================
-- MeowDoro - Shop: item catalog, player inventory, buying + equipping breeds.
-- Run once in Supabase: SQL Editor -> New query -> Run.
--
-- To change a price or name later, edit the row in Table Editor -> items
-- (no code change needed). shop_price = NULL means "not sold in the shop".
-- =============================================================================

-- -----------------------------------------------------------------------------
-- ITEM CATALOG: every obtainable thing (breeds now; hats, wings... later).
-- Everyone may read it; only you (in the dashboard) can change it.
-- -----------------------------------------------------------------------------
create table public.items (
  id          text primary key check (id ~ '^[a-z0-9_]{2,40}$'),
  category    text not null check (category in ('breed', 'hat', 'face', 'shirt', 'wings', 'background', 'title')),
  name        text not null,
  rarity      text check (rarity in ('common', 'rare', 'ultra', 'epic', 'legendary', 'unusual')),
  sprite      text not null,              -- path under public/sprites/
  shop_price  integer check (shop_price is null or shop_price > 0),
  sort_order  integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

alter table public.items enable row level security;

create policy "Anyone can read the item catalog"
  on public.items for select to anon, authenticated
  using (true);

grant select on public.items to anon, authenticated;
revoke insert, update, delete, truncate on public.items from anon, authenticated;

-- -----------------------------------------------------------------------------
-- INVENTORY: what each player owns. Duplicates stack in "quantity"
-- (breeds are always 1 - they can't be duplicated).
-- -----------------------------------------------------------------------------
create table public.inventory (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  item_id     text not null references public.items (id),
  quantity    integer not null default 1 check (quantity > 0),
  acquired_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.inventory enable row level security;

create policy "Players can read their own inventory"
  on public.inventory for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.inventory to authenticated;
revoke insert, update, delete, truncate on public.inventory from anon, authenticated;

-- Which breed the cat is wearing. NULL = the default base cat (Basemeow).
alter table public.profiles
  add column equipped_breed text references public.items (id);

-- -----------------------------------------------------------------------------
-- STARTING SHOP STOCK: 5 cat breeds at 150 MeowCoins each.
-- -----------------------------------------------------------------------------
insert into public.items (id, category, name, sprite, shop_price, sort_order) values
  ('breed_calico',        'breed', 'Calico',        'cats/calico.png',        150, 10),
  ('breed_orange_tabby',  'breed', 'Orange Tabby',  'cats/orange_tabby.png',  150, 20),
  ('breed_scottish_fold', 'breed', 'Scottish Fold', 'cats/scottish_fold.png', 150, 30),
  ('breed_siamese',       'breed', 'Siamese',       'cats/siamese.png',       150, 40),
  ('breed_tuxedo',        'breed', 'Tuxedo',        'cats/tuxedo.png',        150, 50);

-- -----------------------------------------------------------------------------
-- BUY: the server checks the price, your balance and ownership itself.
-- -----------------------------------------------------------------------------
create function public.buy_shop_item(p_item_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_item  public.items;
  v_coins integer;
begin
  if v_uid is null then
    raise exception 'Not logged in';
  end if;

  select * into v_item from public.items
  where id = p_item_id and active and shop_price is not null;
  if not found then
    raise exception 'This item is not for sale.';
  end if;

  -- Lock the player's row so two quick clicks can't spend the same coins twice.
  select coins into v_coins from public.profiles where id = v_uid for update;

  if v_item.category = 'breed' and exists (
    select 1 from public.inventory where user_id = v_uid and item_id = v_item.id
  ) then
    raise exception 'You already own this breed.';
  end if;

  if v_coins < v_item.shop_price then
    raise exception 'Not enough MeowCoins.';
  end if;

  update public.profiles set coins = coins - v_item.shop_price where id = v_uid;

  insert into public.inventory (user_id, item_id) values (v_uid, v_item.id)
  on conflict (user_id, item_id) do update set quantity = public.inventory.quantity + 1;

  return jsonb_build_object('item_id', v_item.id, 'coins', v_coins - v_item.shop_price);
end;
$$;

-- -----------------------------------------------------------------------------
-- EQUIP BREED: must own it. Pass NULL to go back to the base cat.
-- -----------------------------------------------------------------------------
create function public.equip_breed(p_item_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not logged in';
  end if;

  if p_item_id is not null and not exists (
    select 1
    from public.inventory inv
    join public.items it on it.id = inv.item_id
    where inv.user_id = v_uid and inv.item_id = p_item_id and it.category = 'breed'
  ) then
    raise exception 'You don''t own that breed.';
  end if;

  update public.profiles set equipped_breed = p_item_id where id = v_uid;
  return jsonb_build_object('equipped_breed', p_item_id);
end;
$$;

revoke execute on function public.buy_shop_item(text) from public, anon;
revoke execute on function public.equip_breed(text) from public, anon;
grant execute on function public.buy_shop_item(text) to authenticated;
grant execute on function public.equip_breed(text) to authenticated;
