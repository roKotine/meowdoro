-- =============================================================================
-- 011: Backgrounds + Alpha BG Box #1
--  * 15 backgrounds (128x80 pixel art) shown behind the cat on Home and in
--    the inventory. Equipped in a new 'background' slot (none = empty).
--  * Three background rarities with their own duplicate values:
--      Static Colour 5, Static Art 10, Animated 25 MeowCoins.
--  * Alpha BG Box #1: 25 MeowCoins, 50 / 35 / 15 %, no Unusuals.
--    Opened with the existing open_box (duplicates turn into coins).
-- Run once in the Supabase SQL Editor.
-- =============================================================================

-- 1. New rarities -------------------------------------------------------------
alter table public.items drop constraint if exists items_rarity_check;
alter table public.items add constraint items_rarity_check
  check (rarity in ('common', 'rare', 'ultra', 'epic', 'legendary', 'unusual',
                    'bg_colour', 'bg_art', 'bg_animated'));

insert into public.rarities (id, label, sort_order, duplicate_coins) values
  ('bg_colour',   'Static Colour', 60,  5),
  ('bg_art',      'Static Art',    61, 10),
  ('bg_animated', 'Animated',      62, 25);

-- 2. New equip slot -----------------------------------------------------------
alter table public.equipped drop constraint equipped_slot_check;
alter table public.equipped add constraint equipped_slot_check
  check (slot in ('hat', 'eyes', 'face', 'neck', 'body', 'wings', 'clock', 'xp_bar', 'background'));

-- 3. The backgrounds ----------------------------------------------------------
insert into public.items (id, category, name, rarity, sprite, sort_order) values
  -- Static colour
  ('bg_cream_gingham',     'background', 'Cream Gingham',     'bg_colour',   'backgrounds/cream_gingham.png',     600),
  ('bg_lavender_sparkles', 'background', 'Lavender Sparkles', 'bg_colour',   'backgrounds/lavender_sparkles.png', 601),
  ('bg_midnight_diamond',  'background', 'Midnight Diamond',  'bg_colour',   'backgrounds/midnight_diamond.png',  602),
  ('bg_peach_paws',        'background', 'Peach Paws',        'bg_colour',   'backgrounds/peach_paws.png',        603),
  ('bg_sage_stripes',      'background', 'Sage Stripes',      'bg_colour',   'backgrounds/sage_stripes.png',      604),
  ('bg_sky_polka',         'background', 'Sky Polka',         'bg_colour',   'backgrounds/sky_polka.png',         605),
  -- Static art
  ('bg_cozy_bedroom',      'background', 'Cozy Bedroom',      'bg_art',      'backgrounds/cozy_bedroom.png',      610),
  ('bg_library_nook',      'background', 'Library Nook',      'bg_art',      'backgrounds/library_nook.png',      611),
  ('bg_meadow_picnic',     'background', 'Meadow Picnic',     'bg_art',      'backgrounds/meadow_picnic.png',     612),
  ('bg_sakura_cafe',       'background', 'Sakura Cafe',       'bg_art',      'backgrounds/sakura_cafe.png',       613),
  ('bg_starry_rooftop',    'background', 'Starry Rooftop',    'bg_art',      'backgrounds/starry_rooftop.png',    614),
  ('bg_sunny_desk',        'background', 'Sunny Desk',        'bg_art',      'backgrounds/sunny_desk.png',        615),
  -- Animated
  ('bg_cozy_fireplace',    'background', 'Cozy Fireplace',    'bg_animated', 'backgrounds/cozy_fireplace.gif',    620),
  ('bg_firefly_garden',    'background', 'Firefly Garden',    'bg_animated', 'backgrounds/firefly_garden.gif',    621),
  ('bg_rainy_window',      'background', 'Rainy Window',      'bg_animated', 'backgrounds/rainy_window.gif',      622);

-- 4. The box ------------------------------------------------------------------
insert into public.items (id, category, name, sprite, shop_price, sort_order) values
  ('box_alpha_bg_1', 'box', 'Alpha BG Box #1', 'boxes/alpha_bg_1_closed.png', 25, 2);

insert into public.boxes (item_id, open_sprite, unusual_chance) values
  ('box_alpha_bg_1', 'boxes/alpha_bg_1_open.png', 0);

insert into public.box_odds (box_id, rarity, chance) values
  ('box_alpha_bg_1', 'bg_colour',   50),
  ('box_alpha_bg_1', 'bg_art',      35),
  ('box_alpha_bg_1', 'bg_animated', 15);

insert into public.box_drops (box_id, item_id)
select 'box_alpha_bg_1', id from public.items where category = 'background';

-- 5. EQUIP: now also the background slot --------------------------------------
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
  if p_slot is null or p_slot not in ('hat', 'eyes', 'face', 'neck', 'body', 'wings', 'clock', 'xp_bar', 'background') then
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

revoke execute on function public.equip_cosmetic(text, text, text) from public, anon;
grant execute on function public.equip_cosmetic(text, text, text) to authenticated;
