# Two Minds brand mark (archived v3.6.0 icon)

This folder holds the archived v3.6.0 icon source art and exports. It is kept so nothing is lost. The app uses the restored v3.5.0 icon art in `assets/` instead, and nothing in the build references files in this folder.

## Design

Two chess kings face each other across a dark teal board. The left king is warm cream. The right king is amber with a soft glow. A small amber spark sits between them, and a narrow checker strip runs along the bottom. There is no text, so the mark reads clearly at 16 px.

## Source files

| File | Use |
| --- | --- |
| `icon-master.svg` | Full master with background, kings, spark and checker strip. |
| `icon-foreground.svg` | Android adaptive foreground layer, inside the 66% safe zone. |
| `icon-background.svg` | Android adaptive background layer (dark teal gradient). |
| `icon-monochrome.svg` | Android themed (monochrome) layer. |

The SVGs use plain vector shapes and gradients. The background is `#101A1C`; accents use `#F2A93B`, `#FFC65C` and `#F7EFE2`.

## Exports

- `exports/png/` — `icon-16` to `icon-1024`, adaptive foreground sizes, background and monochrome layers.
- `exports/web/` — `icon-512.png` and `icon-1024.png` for web icons.
- `exports/windows/icon.ico` — multi-size Windows icon with 16, 24, 32, 48, 64, 128 and 256 px images.
- `exports/android/mipmap-*/` — legacy launcher icons (`ic_launcher.png`, `ic_launcher_round.png`) for mdpi to xxxhdpi.

## Rebuild (archived only)

`build-branding.mjs` in this folder belongs to the archived v3.6.0 art. Do not run it on the current tree: its paths target the active root `assets/` files and the old `assets/branding/` layout. Use it only in a scratch copy of the v3.6.0 tree. It needs the free `resvg-js` renderer: `npm install --no-save --package-lock=false @resvg/resvg-js`.
