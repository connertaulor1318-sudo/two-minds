# Two Minds brand mark

This folder holds the source art and the exports for the Two Minds app icon.

## Design

Two chess kings face each other across a dark teal board. The left king is warm cream. The right king is amber with a soft glow. A small amber spark sits between them, and a narrow checker strip runs along the bottom. There is no text, so the mark reads clearly at 16 px.

## Source files

| File | Use |
| --- | --- |
| `icon-master.svg` | Full master with background, kings, spark and checker strip. Edit this first. |
| `icon-foreground.svg` | Android adaptive foreground layer, inside the 66% safe zone. |
| `icon-background.svg` | Android adaptive background layer (dark teal gradient). |
| `icon-monochrome.svg` | Android themed (monochrome) layer. |

The SVGs use plain vector shapes and gradients. You can edit them in any text editor or vector tool. The background is `#101A1C`; accents use `#F2A93B`, `#FFC65C` and `#F7EFE2`.

## Exports

- `exports/png/` — `icon-16` to `icon-1024`, adaptive foreground sizes, background and monochrome layers.
- `exports/web/` — `icon-512.png` and `icon-1024.png` for the web favicon and site icons.
- `exports/windows/icon.ico` — multi-size Windows icon with 16, 24, 32, 48, 64, 128 and 256 px images.
- `exports/android/mipmap-*/` — legacy launcher icons (`ic_launcher.png`, `ic_launcher_round.png`) for mdpi to xxxhdpi.

The app reads the copies in `assets/` at the project root (`assets/icon.png`, `assets/icon.ico`, `assets/icon-foreground.png`, `assets/favicon.png`, and so on). The Electron build copies `assets/icon.ico`, `assets/icon.png` and `assets/icon-rounded.png` into the app package. The Android adaptive icon uses `assets/icon-foreground.png`, `assets/icon-background.png` and `assets/icon-monochrome.png`.

## Rebuild

1. Edit the SVG source.
2. Run `npm install --no-save --package-lock=false @resvg/resvg-js`.
3. Run `node scripts/build-branding.mjs`. It renders every PNG, the `.ico` and the Android mipmap exports, and copies the root `assets/` files.

No paid tools are needed. The exports are made with the free `resvg-js` renderer.
