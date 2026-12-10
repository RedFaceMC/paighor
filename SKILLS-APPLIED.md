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
