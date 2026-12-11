import { useState } from "react";
import { COSMETIC_LIFT, LAYER_ORDER } from "../core/cosmetics";
import type { CosmeticSlot, UnusualEffect } from "../lib/api";
import { useImagesReady } from "../lib/preloadImages";
import { useLevelUp } from "./LevelUpEffect";
import { UnusualEffectLayer } from "./UnusualEffectLayer";

/**
 * Layered cat avatar (design doc section 1).
 *
 * Every layer is a 64x64 PNG with the item drawn exactly where it sits on
 * the cat; cosmetic layers are lifted by COSMETIC_LIFT_PX to line up.
 * Order (back to front): effects (far side), wings, cat, body, neck, face,
 * eyes, hat, effects (near side).
 *
 * The cat only appears once every layer has loaded, so it never shows up
 * piece by piece. When the outfit changes, the old one stays until the new
 * one is ready.
 */

const SPRITE_SIZE = 64;

interface Props {
  /** Breed sprite, path under public/sprites. */
  body?: string;
  /** Sprite per worn cosmetic slot. */
  equipped?: Partial<Record<CosmeticSlot, string>>;
  effects?: UnusualEffect[];
  /** Whole-number scale keeps pixel art crisp. */
  scale?: number;
  className?: string;
  /** When the player levelled up (ms): plays the level-up effect + a bounce. */
  levelUpAt?: number | null;
}

export const spriteUrl = (path: string) =>
  `${import.meta.env.BASE_URL}sprites/${path}`;

interface Layers {
  key: string;
  list: { layer: string; url: string }[];
  effects: UnusualEffect[];
}

export function CatAvatar({
  body = "cats/basemeow.png",
  equipped = {},
  effects = [],
  scale = 3,
  className = "",
  levelUpAt = null,
}: Props) {
  const size = SPRITE_SIZE * scale;
  const list = LAYER_ORDER.flatMap((layer) => {
    const src = layer === "cat" ? body : equipped[layer];
    return src ? [{ layer, url: spriteUrl(src) }] : [];
  });
  const key = list.map((l) => l.url).join("|") + "#" + effects.join(",");
  const ready = useImagesReady(list.map((l) => l.url));

  // Last outfit that fully loaded (kept on screen while a new one loads).
  const [shown, setShown] = useState<Layers | null>(null);
  if (ready && shown?.key !== key) setShown({ key, list, effects });
  const current = ready ? { list, effects } : shown;
  const levelUpGif = useLevelUp(levelUpAt);

  return (
    <div
      className={`relative ${className}`}
      style={{ width: size, height: size }}
    >
      {/* The cat (bounces on level-up) */}
      <div className={`absolute inset-0 ${levelUpGif ? "levelup-bounce" : ""}`}>
        {current?.effects.map((fx) => (
          <UnusualEffectLayer key={fx} effect={fx} size={size} part="back" />
        ))}
        {current?.list.map(({ layer, url }) => (
          <img
            key={layer}
            src={url}
            alt={layer === "cat" ? "Your cat" : ""}
            draggable={false}
            className="pixelated absolute inset-0 h-full w-full select-none"
            style={layer === "cat" ? undefined : { transform: COSMETIC_LIFT }}
          />
        ))}
        {current?.effects.map((fx) => (
          <UnusualEffectLayer key={fx} effect={fx} size={size} part="front" />
        ))}
      </div>
      {/* Level-up effect, in front of the cat */}
      {levelUpGif && (
        <img
          src={levelUpGif}
          alt="Level up!"
          draggable={false}
          className="pixelated pointer-events-none absolute inset-0 size-full select-none"
        />
      )}
    </div>
  );
}
