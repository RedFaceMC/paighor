# PAIGHOR — playable vertical slice

A 3D open-world browser prototype inspired by the Paighor GDD: four
districts (Islamabad, Rawalpindi, Peshawar, Mansehra), six drivable vehicle
types, traffic, pedestrians, Safe City police heat, delivery contracts,
weather, and a day/night cycle.

The full document (4 regions, 5 acts, stealth raids, inventory, wildlife,
story characters) is a multi-year AAA production. This slice builds the
core loop first and is meant to be expanded.

## Play online (GitHub Pages)

The game is published at: https://redfacemc.github.io/paighor/

Or serve the folder locally:

```
python3 -m http.server 8765
# then open http://127.0.0.1:8765/
```

A single-file build is also included: `paighor-standalone.html`.

## Run

Open `index.html` in the AntiGem chat (the app serves it from disk) or in a
browser with the folder kept together.

```
paighor/
  index.html
  style.css
  js/core.js      engine, sky, lights, textures, audio, weather hooks
  js/regions.js   the four district configs (palette, density, weather)
  js/story.js     four-act / twelve-chapter campaign data and state
  js/vehicles.js  six vehicle models + police car
  js/effects.js   skid marks, smoke, sparks, rain/snow particles
  js/world.js     city, roads, buildings, traffic, peds, landmarks, hills
  js/player.js    per-vehicle physics, on-foot mode, camera, enter/exit
  js/main.js      loop, police, missions, HUD, minimap, travel, input
  lib/three.min.js
```

## Controls

| Key | Action |
| --- | --- |
| WASD / Arrows | Drive, steer, walk |
| Shift | Nitro (drive) / sprint (foot) |
| Space | Handbrake drift |
| E | Get out / steal the nearest parked car |
| F | Attack with selected weapon |
| Q | Weapon wheel (ammo · condition · carry · reload/clean) |
| I | Social interaction wheel (greet · bargain · intimidate · defuse) |
| C | Smartphone (contacts · rides · wallet · pins · photo) |
| Z | Low cover / blend in crowds (foot; slower movement; less heat) |
| L | Load-shedding darkness toggle (stealth) |
| T | Travel between districts (also MAP on touch) |
| M | City atlas (map + district guide) |
| Enter | Start story / continue run |
| H | Horn |
| R | Unstick the car |
| V | Mute audio |
| P / Esc | Pause / close the map |

Touch: dynamic left joystick (up = throttle, down = brake/reverse),
DRIFT and NITRO buttons, EXIT and MAP buttons. The map screen has a
TRAVEL shortcut, district chips, area labels, a route line and a live
legend. Progress saves automatically after each story stage
(`localStorage` key `paighor_save_v2`); Settings can reset it.

## Implemented

- Procedural 12x12 block city: tiled sidewalks, zebra crossings, stop bars,
  double-yellow avenues, tyre wear, patches and manholes, parks with
  ponds, plazas with fountains, ~300 buildings with shopfront, balcony,
  AC-unit and grime detail, street lamps, trees, bazaar awnings and stalls.
- Street furniture: bins, benches, chai carts, bus stops and rooftop
  billboards; working traffic signals at half the junctions.
- Lighting: bright morning start, slower 12-minute day cycle, moonlight,
  four pooled street-light sources that follow the player, additive lamp
  pools and a real headlight spotlight on the player car.
- Traffic: mixed car sizes, signals, stop-line braking, queueing and
  head/tail lights; pedestrians with kids, joggers, standers and vendors,
  idle sway, hats and watching behaviour.
- Full city map (M) with area labels, legend, live traffic, parked cars,
  mission, police and a compass; minimap gains traffic, view cone and N.
- **Living world:** contextual crowd reactions (accident gathering,
  street-fight onlookers + smartphone recording, khokha haggling,
  scattering on gunfire, panic on vehicle hits); daily routines keyed
  to time-of-day (morning nashta/dhaba, afternoon bazaar, late-night
  chai stalls); kids, elders, joggers, standers, vendors; crowd
  avoidance; panic/flee; smart NPC kinds.
- **Tiered wanted:** Traffic Wardens → Dolphin Patrol → Eagle Patrol →
  Elite Force → Elite 4x4 + Tactical units; flashing police, speed
  scaling, spawn counts; Safe City heat.
- **Weapons & combat** (`js/weapons.js`):
  * Concealed sidearms (max two on-body): **TT Pistol (30 Bore)**,
    **9mm Semi-Auto (Glock / Zigana style)**, **Snub-Nose Revolver**.
  * Long guns (slung over shoulder / chadar-duffel / vehicle trunk;
    exposed rifle in markets / checkpoints raises wanted): **AK-47 /
    Type 56** (wood / folding stock variants; dust + mud tolerant),
    **12-Gauge Pump-Action Shotgun**, **Bolt-Action Hunting Rifle**,
    **MP5**.
  * Melee / improvised: **Danda**, **Iron Rod**, **Peshawari Chaku**,
    **Tire Iron / Wrench**.
  * Throwables: **Firecrackers (Patakhas)** sound distractions,
    **Molotov Cocktails** area denial, **Tear Gas / Smoke**.
  * Ballistic-style hitscan cones, shotgun pellets, per-weapon damage,
    range, recoil, spread, magazine + reserve, reload time, cooldown,
    loudness; condition 0..100 + dust; **jams** cleared at `CLEAN` or
    **DARRA GUNSMITH** (Darra Adam Khel workshop style); `snub`
    revolver has zero jamming risk; slower reload on `snub`; heavy
    stopping power on `tt_pistol`; low recoil on `glock`; `ak47` heavy
    damage; `shotgun` close-range spread in galis; `hunting` rooftops
    + mountain passes; `mp5` tactical squads.
  * Gritty street brawling building blocks: in-front melee hitscan,
    grappling/counters/environmental takedowns are extension points;
    currently `F` strikes/shoots/throws; `F` + melee silent takedowns
    with `chaku`; condition/dust tracked.
  * **Cultural stealth:** `Z` low cover / blend into dense bazaar
    crowds (slower movement; nearby crowd reduces heat gain); `L`
    toggles load-shedding darkness; panic reaction channels; ambient
    noise (generators, wedding fireworks / `firecracker`) for shot
    timing. Silent takedowns with `chaku`; cover transitions are
    simplified rather than full animated ledge mantling.
- **Smartphone** (`js/phone.js`, `C`): mission contacts, phone
  numbers, ride-hailing to districts, **Easypaisa / JazzCash** wallet
  transfers (local cash checks + transaction log), map pins
  (mission / here / landmark + custom), photo mode (`renderer`
  canvas `toDataURL`, browser PNG download).
- Four distinct districts with their own skyline palette, haze, ground,
  traffic/pedestrian density, landmark and mission payout. Travel keeps
  your cash and current car:
  - Islamabad — Faisal Mosque, rain, wide planned roads.
  - Rawalpindi — Raja Bazaar clock tower, dense brick bazaars.
  - Peshawar — Bala Hisar fort, sandstone frontier streets.
  - Mansehra — rock edicts, river, snow-capped ridges and snowfall.
- Six drivable vehicles (Mehran, Civic, Hilux, Land Cruiser, rickshaw,
  bus) with individual mass, grip, acceleration, top speed, wheelbase,
  camera distance and health. Parked cars can be stolen on foot.
- Arcade physics with lateral grip, handbrake drift, nitro, suspension
  bob/roll, steering front wheels, collision sparks, damage smoke and
  a destruction explosion.
- Instanced traffic that brakes for the player and pedestrians in its lane.
- Instanced pedestrians with sidewalk routing, road crossings, panic
  fleeing, limb-swing walk cycles and local crowd separation.
- 5-star Safe City heat: running over civilians raises heat, police cars
  spawn, chase, ram (with impulse), flash their light bars, then leave.
- Four-act, twelve-chapter story campaign across all four districts:
  pickup and drop-off stages, escalating payouts, act intro cards,
  automatic route advance between acts, a finale bonus and an ending
  screen, then endless free-roam contracts.
- Redesigned HUD: player card with cash/stars/health/region, live
  compass strip, mission card with stage brief, clock/weather pill,
  speedometer gauge and a minimap with health and heat rings.
- Tabbed pause menu (Resume, City Map, Story, Controls, Settings) plus
  a full atlas screen with district sidebar, district chips, route line,
  scale bar and coordinates.
- Atlas travel cards with district colours, story progress, weather,
  landmark and payout, keeping your cash, car and heat.
- Automatic save/load of cash, story chapters, stage progress and mute
  state; a backup key restores the previous save if the live one is
  corrupt, and saves from a newer build are refused instead of applied.
  Free-roam mode is available from the title and ending screens.
- Phone polish: notch-safe HUD insets, 74px touch pads, a radial-deadzone
  joystick with a soft response curve, compact HUD at 380px wide,
  adaptive render resolution that trades pixels to hold the frame rate,
  fullscreen button and `prefers-reduced-motion`-aware camera shake.
- Camera/game-feel polish (from `camera-systems`, `game-feel`,
  `performance-optimization`, `game-ui-ux`, `save-systems`,
  `input-systems`, `procedural-gen`, `level-design`, `audio-design`
  and `threejs-*` skills): speed + aspect-aware pullback keeps the
  whole car in frame on portrait/landscape, smooth trauma shake instead
  of per-frame random, FOV widens with speed, FULLSCREEN control,
  `orientationchange` + `resize` re-fit, backup + corrupt-save recovery.
- Landscape full-screen mode: the game renders in a fixed 1980x1020
  coordinate space (horizontal aspect) and is scaled to cover the
  window, so the HUD, minimap, pause menu and atlas all stay in a
  horizontal layout and fit every phone (held horizontally).
- Day/night cycle with sky gradient, fog, sun/moon/stars/clouds,
  window/street-lamp emissive lights and car headlight cones.
- Weather particles: rain in Islamabad, snowfall in Mansehra.
- HUD: cash, stars, minimap, speed/gear, vehicle name, health, prompts,
  region tag and toasts.
- Synthesised engine audio (Web Audio), no external assets beyond Three.js.
- Keyboard + touch controls, pause, travel map, wasted/respawn flow.

## Skills pack (ideas borrowed from open-source game repos)

The C++/Godot libraries cannot run inside a Three.js page, so the slice
re-implements their core techniques in JavaScript:

- Jolt Physics -> impulse collision response, yaw kick, suspension
  weight transfer and car-vs-traffic push.
- Recast Navigation -> lane yielding for traffic and local crowd
  separation for pedestrians.
- Effekseer -> GPU particle pools for sparks, smoke, exhaust, rain/snow.
- ozz-animation -> procedural hinged limb rig for the player and peds.
- Material Maker -> canvas-baked road/sidewalk/facade textures.
- meshoptimizer -> instanced buildings, traffic, wheels, peds and effects.
- Terrain3D / TerraForge3D -> procedural hills, snow caps and river.

## Next milestones

1. Hand-to-hand combat + firearm hit reactions (currently no combat).
2. A street-race route on the Margalla road with drift scoring.
3. The Blue Area stealth heist: guards, CCTV cones, EMP gadget.
4. Wet-road grip and puddles while it rains; tyre spray.
5. Radio stations with a district DJ and a character portrait.
6. Expand each district into a true streamed tile instead of the shared grid.
