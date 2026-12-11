# PAIGHOR (پیغور) — Pakistani Open-World (Browser / Three.js)

A playable 3D open-world browser game prototype set in **Pakistan** (only these 4 cities/districts): **Islamabad, Rawalpindi, Peshawar, Mansehra**. Built with vanilla JS + Three.js (vendored). No build step.

> This is a **playable vertical slice**, not a finished AAA game. The goal is a solid base other AIs/devs can extend toward a bigger GTA-style Pakistani open world.

## Play / Run

- **Live (GitHub Pages):** https://redfacemc.github.io/paighor/
- **Standalone single-file:** `paighor-standalone.html` (open directly, or serve the folder)
- **Local (recommended):**
  ```bash
  python3 -m http.server 8765
  # open http://127.0.0.1:8765/
  ```

## Repo layout

```
paighor/
  index.html              # game shell + HUD markup
  style.css               # HUD/menu/responsive styles
  paighor-standalone.html # single-file build (scripts inlined)
  lib/three.min.js        # vendored Three.js r0.160 (global build)
  js/
    core.js       # renderer, scene, sky, lights, camera helpers, audio
    regions.js    # 4 district configs (palette, density, weather, landmarks)
    story.js      # 4-act / 12-chapter campaign + free-roam state
    vehicles.js   # vehicle models/specs
    effects.js    # particles/smoke/sparks/weather
    world.js      # procedural city, roads, buildings, props, peds, traffic
    player.js     # car/foot movement, camera, enter/exit
    weapons.js    # weapons, hitscan, reload, wheel
    phone.js      # in-game phone UI
    main.js       # game loop, HUD, menus, input, missions, police, save
  README.md
  SKILLS-APPLIED.md
```

## Controls (default, rebindable in Settings → KEYBINDS)

| Action | Default |
|---|---|
| Move | W A S D / Arrow Keys |
| Sprint / Nitro | Left Shift |
| Jump / Handbrake | Space |
| Interact / Talk / Buy | E |
| Steal / Drive / Exit Car | F |
| Fire / Shoot | Right Mouse Button |
| Reload | R |
| Crouch | C |
| Map | M |
| Goals | G |
| Pause / Menu | P / Esc |
| Horn | H |

Mouse: camera/look + click actions. Keybinds are saved to `localStorage` (`paighor_keybinds`).

## Mobile / Desktop behavior

- **Desktop (auto):** wide screen + fine pointer => desktop layout (no phone touch pads). 
- **Mobile (auto):** touch/coarse pointer => compact touch controls (joystick + **Interact** + **Sprint**) so gameplay stays visible.
- **Desktop Mode toggle:** Main Menu button and Settings → Display → Desktop Mode. Useful with browser “Desktop site”.
- **Contextual prompt (GTA-style):** bottom-right prompt appears only when near something usable (e.g. `[F] Steal Car`, `[E] Talk`, `[E] Buy Chai Rs 80`), disappears when you walk away.

## What is implemented

- **4 districts only:** Islamabad, Rawalpindi, Peshawar, Mansehra (travel keeps cash/car/heat). Each has its own palette/haze/weather/landmark/payout.
- **Procedural city:** road grid, sidewalks, crossings, buildings, parks/plazas, street lamps, props, traffic signals, landmarks (Faisal Mosque / Raja Bazaar Clock Tower / Bala Hisar Fort / Mansehra rock/river feel).
- **Vehicles:** Mehran, Civic, Hilux, Land Cruiser, rickshaw, bus (+ police). Steal/enter/exit, driving physics, drift/nitro, damage.
- **Traffic + pedestrians:** instanced traffic with braking; instanced peds with sidewalk routing, crossing, panic/flee, crowd separation, idle/sit pose, city-flavored kinds (family, student, vendor, elder, police, etc.).
- **Police/wanted:** star heat, police chase/spawn, ram/pressure, decay.
- **Missions/story:** 4-act / 12-chapter campaign across the 4 districts + free-roam contracts; rewards; autosave.
- **Combat/weapons:** weapon wheel, melee/ranged basics (hitscan), reload/condition (see `js/weapons.js`).
- **Phone:** contacts/rides/wallet/pins/photo (`js/phone.js`).
- **HUD/menus:** minimap + compass, speedo, mission/quest box, cash/health/stars, pause menu, full map/travel, settings.
- **Save:** `localStorage` key `paighor_save_v2` (+ backup `paighor_save_v2_bak`).
- **Audio:** synthesized Web Audio (no external audio assets).

## Important constraints (keep these)

- Keep it **Pakistan** (Urdu/sh Urdu flavor, shalwar kameez, chai, mosques, truck art, bazaars). **No USA/Vice City reskin.**
- **Only the 4 cities** above. Do not add new cities unless explicitly requested.
- Do **not delete**: HUD, Map, Travel System, Money Rs, Missions, Pause Menu, Settings/Goals systems.
- Keep **mobile-friendly** (performance matters). Prefer instancing/simple meshes over heavy postprocessing.

## Next steps for AI contributors (toward a GTA6-like feel, realistically)

High-impact, feasible next slices:
1. **Contextual interactions expansion:** sit/eat/drink/buy/enter doors/pickups with real world props + animations (hook into `getContextAction()` / `doContextAction()` in `js/main.js`).
2. **Better character animation:** proper rigged/animated models (or richer procedural anims) for walk/run/fight/enter car.
3. **Vehicle feel:** wheel suspension, better collisions, damage/deformation, traffic AI lanes.
4. **Combat:** lock-on/aim, hit reactions, ragdoll-lite, weapon feedback.
5. **World density & detail per district:** Islamabad (Faisal Mosque/Monument/F-9/Daman-e-Koh), Rawalpindi (Raja Bazaar/Saddar/Murree Rd), Peshawar (Qissa Khwani/Bala Hisar/truck art), Mansehra (river/bridge/trout/pine/mist) — add props/NPC routines, not new cities.
6. **Graphics (mobile-safe):** better materials, baked light feel, day/night color grading, fog per district; optional postprocessing behind a quality setting (bloom/AA) for desktop only.
7. **Missions/characters:** story characters, cutscenes, voice/text dialogue, wanted escalation set-pieces.
8. **Performance:** LOD, occlusion/culling, texture atlases, profiling on low-end phones.

## Notes for AIs

- No bundler. Scripts are loaded as classic globals in order (see `index.html`).
- After changing JS/CSS, rebuild standalone: `python3 build_standalone.py` (keeps `paighor-standalone.html` in sync).
- Quick checks: `node --check js/*.js` then run `python3 -m http.server 8765`.
- Keep the 4-city constraint and Pakistan identity intact.
- Main files to edit: `js/main.js` (HUD/input/loop/missions), `js/world.js` (city/peds/props), `js/regions.js` (4 cities), `js/player.js` (movement/camera), `js/weapons.js`, `js/phone.js`, `style.css`, `index.html`.
