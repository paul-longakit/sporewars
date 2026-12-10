# Art (`src/art`)

## Overview
Defines the 18-key sprite registry, inline SVG sticker illustrations, custom PNG unit asset mappings, and an asynchronous browser image loader that builds a `SpriteAtlas` with automatic SVG data-URI fallback.

## Interface
- `SpriteKey` union type covering the 18 supported sprite identifiers (`swordsman_1`, `swordsman_2`, `archer_1`, `archer_2`, `knight_1`, `knight_2`, `wall_archer`, `tower_mage`, `castle_tower`, `castle_wall`, `swarmer`, `tank`, `acid`, `spiky_boss`, `proj_arrow`, `proj_magic`, `proj_acid`, `grass_tuft`) `[svgSprites.ts:SpriteKey]`
- `SpriteAtlas` (`Partial<Record<SpriteKey, HTMLImageElement>>`) `[svgSprites.ts:SpriteAtlas]`
- `loadSpriteAtlas(): Promise<SpriteAtlas>` `[svgSprites.ts:loadSpriteAtlas]`

## Invariants
- Every `SpriteKey` has a corresponding inline SVG string in `RAW_SVGS` (`Record<SpriteKey, string>`) `[svgSprites.ts:RAW_SVGS]`
- Keys present in `CUSTOM_UNIT_URLS` attempt loading their custom PNG URL first and fall back to the URL-encoded SVG data URI (`data:image/svg+xml;charset=utf-8,...`) on load error `[svgSprites.ts:loadSpriteAtlas]`, `[svgSprites.ts:CUSTOM_UNIT_URLS]`
- `loadSpriteAtlas` never rejects on individual sprite load failures; both primary and fallback `onerror` handlers resolve and omit the failed key from the returned `SpriteAtlas` `[svgSprites.ts:loadSpriteAtlas]`
- `wrapStickerSvg` duplicates its inner SVG markup into a white halo group (`stroke="#ffffff" stroke-width="8"`) beneath the foreground group, defaulting dimensions to `80x80` `[svgSprites.ts:wrapStickerSvg]`

## Side Effects
- `loadSpriteAtlas` constructs browser `Image` (`HTMLImageElement`) instances and initiates network requests for `./assets/units/*.png` assets (for keys in `CUSTOM_UNIT_URLS`) or inline SVG data-URI decoding via `img.src` assignment `[svgSprites.ts:loadSpriteAtlas]`, `[svgSprites.ts:CUSTOM_UNIT_URLS]`

## Verification
- Run: `npm test`
