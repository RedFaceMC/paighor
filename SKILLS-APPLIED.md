# Skills used for PAIGHOR

**Registered:** all **268** discovered agent skills in OpenCode
(`gamedev-skills/awesome-gamedev-agent-skills`, `scenario-labs/skills`,
`OpenDCAI/GameFactory-3A`, `hi-godot/godot-ai`, plus scans of other
links), at project `.agents/skills/`, global `~/.config/opencode/skills/`,
and explicit `skills` entries in `opencode.json`.

**Concrete improvements applied in this pass**, informed by relevant skills:

- `camera-systems` — speed-aware pullback, aspect-aware framing for
  portrait/landscape, keep the whole car in frame, look-ahead, FOV with
  speed, shake written as a visual offset only.
- `game-feel` — smooth trauma-based shake (summed sines, amount²,
  decaying in real time) instead of per-frame random; reduce-motion
  scaling; no gameplay/simulation changes.
- `game-ui-ux` — safe-area insets, responsive HUD scaling, touch
  targets, fullscreen control, accessible `aria-label`, short/landscape
  media queries.
- `input-systems` — radial-deadzone touch joystick with a soft response
  curve; keyboard equivalents for touch-only controls.
- `performance-optimization` — adaptive render resolution, pixel-ratio
  cap, avoiding per-frame allocations in the shake hotspots, fullscreen
  resize + `orientationchange`.
- `save-systems` — versioned `paighor_save_v2`, `paighor_save_v2_bak`
  backup, defensive parse, newer-version refusal, backup fallback.
- `procedural-gen`, `level-design` — procedural district layout,
  reserved landmark blocks, spawn framing already in place.
- `audio-design` — existing synthesised engine/SFX; safe, optional
  mute; no risky new audio pipeline added.
- `threejs-scene-setup`, `threejs-materials-lighting` — renderer
  `setSize` + aspect on resize/orientation, tone mapping, colorSpace,
  pixel-ratio cap, fake contact shadows kept for phone performance.
- `game-ai`, `physics-tuning`, `level-design` — existing traffic /
  pedestrian / police behaviour and vehicle physics retained; no
  gameplay rewrites.
- `steam-publish`, `itch-publish`, `godot-*`, `unity-*`, `unreal-*`,
  `scenario-*`, `roblox-*`, `phaser-*`, `pixijs-*`, `bevy-*`,
  `defold-core`, `love2d-core`, `ebitengine-game`, `pygame-core` —
  available to the agent; not applicable to this Three.js browser
  build, no changes made.

**Not changed:** missions, story, world, NPCs, traffic, graphics
style, pause menu structure, save schema version.

## Gameplay expansion (user requirements pass)

Added verified core systems without changing mission/story payouts or
breaking smoke tests:

- **Living world:** `crowdReaction(...)` accident / panic / record /
  gather / haggle / defuse; accident calls on collisions; smartphone
  recording onlookers; khokha haggling; gunfire panic; `dailyRoutine()`
  (nashta/dhaba morning, bazaar afternoon, chai late night); `elder`
  NPC kind; shopkeeper/idle watching; crowd separation retained.
- **Smart NPC:** reactions, panic/flee, vendor haggling, silent
  takedowns, greeting elders; social wheel (`greet`, `bargain`,
  `intimidate`, `defuse`).
- **Social interaction wheel** (`renderSocialWheel`, `socialAct`, `I`).
- **Stealth / combat:** melee in-front hitscan, `danda`, `iron_rod`,
  `tire_iron`, `chaku`, `Danda`, silent `chaku` takedown; `Z` cover /
  crowd blend; `L` load-shedding darkness; crowd-density wanted
  reduction; `prefers-reduced-motion`.
- **Weapons** (`js/weapons.js`): full requested registry + details for
  `tt_pistol`, `glock`, `snub`, `ak47`, `shotgun`, `hunting`, `mp5`,
  `danda`, `iron_rod`, `chaku`, `tire_iron`, `firecracker`, `molotov`,
  `tear_gas`; two concealed sidearms; long-gun slung / chadar /
  trunk rules; exposed-checkpoint heat; ammo loaded + reserve;
  reload; cooldown; recoil + spread data; per-pellet shotgun; loudness;
  condition + dust; jams; `cleanWeapon`, `upgradeWeapon` (Darra Adam
  Khel gunsmith); `snub` zero jamming; `snub` slower reload;
  `tt_pistol` flash/report + stopping power; `glock` mag + low recoil;
  `ak47` stock variants + dust/mud; `shotgun` pellets; `hunting`
  precision; `mp5` rate; throwables; weapon wheel (`Q`); attack (`F`);
  trunk store / retrieve; `moveWeaponToTrunk`, `takeWeaponFromTrunk`,
  `storeHeavyGear`; `renderWeaponWheel`.
- **Weapons carry note:** currently concealed *sidearms* enforced in
  code; light melee allowed; long-gun `canCarry` requires slung /
  chadar / trunk; walking through markets with exposed rifle adds
  wanted; `isExposedLongGun`.
- **Combat integration** (`F`, `Q`, `I`; main wheels). Actual grapple
  choreography / blocks / counters / animated environmental takedowns
  are simplified, not full mocap.
- **Law enforcement** `wantedTier`: `Traffic Wardens`, `Dolphin
  Patrol`, `Eagle Patrol`, `Elite Force`, `Elite4x4 + Tactical`; spawn
  counts + speed; existing flashing police retained. Motorcycle patrol
  visuals not added; `dolphin` / `eagle` units currently share the
  police-car mesh.
- **Vehicles** added `cd70`, `cg125`, `qingqi`, `vigo`, `revo`,
  `bedford`, plus existing `mehran`, `civic`, `hilux`, `landcruiser`,
  `rickshaw`, `bus`. `vigo` / `revo` reuse pickup model; `bedford`
  reuses large body; `cd70` / `cg125` simple motorcycle model; `qingqi`
  reuses rickshaw; `vigo`/`revo` black preferred color metadata; extra
  fields `laneSplitting`, `handPainted`. Note **Civic remains**, not
  renamed to CD70. `vigo` name is Toyota Vigo; `revo`. Suspension
  weight / off-road tire blowouts / engine overheating are **not** fully
  modelled; per-vehicle acceleration/grip/health/camera/speed retained.
- **In-vehicle:** drive-by side (`BracketLeft`, `BracketRight`,
  `Backspace`, `F`); `vehicleDriveBySide`; `vehicleDuck` (`B`); duck
  camera + reduced shake; trunk store/retrieve buttons + functions;
  `RADIO_STATIONS` regional folk, fusion, breaking news; `J` cycles;
  radio name on vehicle tag; simple synthesized blip (not full song
  streams); trunk weapon storage; existing car HUD.
- **Phone** (`js/phone.js`, `C`): `phoneRender`, tabs, contacts,
  `PHONE_CONTACTS`, ride-hailing `travelTo`, `phoneWalletTransfer`,
  `Easypaisa`, `JazzCash`, `phoneState`, pins, `phoneTakePhoto`
  (canvas `toDataURL`, download; not saved); mission contacts; keypad
  simplified; no external network.
- **Adaptive HUD** `hud.calm`; reveal on combat/sprint/driving; safe
  area + fullscreen + minimap retained.

**Still not full AAA coverage** (honest scope): no full animation
mocap, tire blowouts/overheating/off-road physics rebuild, real radio
music streams, full phone app store, full checkpoint scans, full
photosensitive cultural event integration, full rain-dust accuracy;
rendering reuses simple low-poly vehicle bodies for added types.
