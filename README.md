# Ashen Sanctum — Pixelcore v0.2.0 Souls-like Demo

A playable 2D Souls-like pixel-art game scene built with **[pixelcore v0.2.0](https://github.com/xikhar/pixelcore)** — a zero-dependency WebGL2 deferred 2D lighting engine. No Blender, no Unity, no sprite sheets, and no AI-generated image assets.

![Ashen Sanctum — Opening Bonfire Shrine](shots/opening.png)
![Ashen Sanctum — Hollow Sentinel & Golden Boss Fog Gate](shots/foggate.png)

## Quick Play (Zero Install)

1. **Instant single-file HTML (no server needed):**
   Open [`dist/ashen-sanctum.html`](dist/ashen-sanctum.html) directly in any browser with WebGL2 (Chrome, Edge, Firefox, Safari).
2. **Or run locally with any static server:**
   ```bash
   npx serve .
   ```
   Then open `http://localhost:3000/` (or `http://localhost:3000/dist/ashen-sanctum.html`).

## Controls

| Action | Keyboard / Mouse | On-Screen Button |
|---|---|---|
| Move | `A` / `D` or `←` / `→` | `◀` / `▶` |
| Jump | `Space` / `W` | `JUMP` |
| Broadsword Slash | `J` / `Z` / `Left Click` | `SLASH` |
| Dodge Roll (i-frames) | `Shift` / `K` | `ROLL` |
| Rest at Sacred Bonfire | `E` (near Bonfire) | `BONFIRE` |
| Drink Estus Flask | `Q` | `ESTUS` |

## What's Inside

- `main.js` — Complete procedural gothic architecture (`sky`, `bg3`, `bg2`, `bg1`, `ground`, `sanctum`, `fore`), real-time WebGL2 moonlight + 4 warm fire/gold point lights, swinging wrought-iron lantern, billowing crimson banners, drifting ash weather, playable Ashen Knight, and patrolling Hollow Sentinel.
- `index.html` — Responsive WebGL2 canvas with dark-fantasy Souls HUD and on-screen controls.
- `dist/ashen-sanctum.html` — Self-contained single-file HTML build (`2.62 MB`, 148 ES modules inlined).
- `engine/` — Bundled pixelcore v0.2.0 WebGL2 + Web Audio engine (MIT License).
- `DECISIONS.md` & `plan.json` — Scene frame spec and layout plan.
