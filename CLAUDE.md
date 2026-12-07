# Olde Highlander Explorer

`site/` is the published artifact, file for file: https://claude.ai/artifact/LBxnzMWEKmsG15wuGmdpt9
(slug `9b6574b2-2115-4e44-b370-c4eae2c9f1f2`, shared publicly, so publishes need `shared_live: "public"` and
`artifact_title: "Olde Highlander Explorer"`). GitHub: https://github.com/ddemuro1/olde-highlander-explorer

## Publishing

1. `node tools/release.js`: stamps every script and stylesheet in `site/index.html` with `?v=<content hash>`
   (never edit those by hand) and prints the files that differ from the `live` branch, as a `files=[...]`
   list ready for `publish_files`.
2. Commit, then `publish_files` in patch mode with that list (`as` = path under `site/`).
3. `git push`, then `node tools/release.js --mark`: moves the `live` branch to HEAD and pushes it.

The `live` branch always marks the commit that is on the artifact, so GitHub and the artifact stay in step.

## Checking changes

Before publishing anything that affects the 3D view, run `tools/check.sh` and look at the PNGs in `shots/`.
It serves `site/` locally and drives headless Chromium with software WebGL into `?check` mode
(`site/js/check-mode.js`): a scene set by URL (hour, weather, viewpoint, graphics, pinned clock `t`) plus a
status badge with renderer, errors, shader errors, lit windows, cars with lights, spotlights and more.
One scene: `tools/check.sh night-car "hour=20&view=car&graphics=high&t=150"`. Parameters are documented at
the top of `check-mode.js`. Software rendering runs at about 1 frame per second.

Each standard scene is compared with its approved screenshot in `tools/baselines/`; the run fails when one
differs (mean difference or number of changed blocks over the limit). After an intended visual change,
`CHECK_UPDATE=1 tools/check.sh` saves new baselines: look at them, then commit them with the change.

GitHub Actions (`.github/workflows/check.yml`) runs the same scenes on every push: errors fail the run,
baseline differences show as warnings, and the screenshots are attached to the run as `check-shots`.

The same badge works for a person: open the artifact URL with `?check&hour=21&view=car`.

Inside Lot 251's house: `view=house:<spot>` (foyer, kitchen, stairtop, ... listed in `check-mode.js`) or
`view=house:x,y,lookX,lookY[,pitch]` in plan feet. `&interior` walks the whole house from the front porch on a
0.25 ft grid with the app's own collision and floor rules and fails the check if a room or unlocked door is not
reached, the floor jumps, or the stairs stop short of the top landing (the `house-day` scene runs it).

## Notes
- Night lighting lives in `site/js/world-env3d.js` (windows schedule, headlights, spotlights, spills);
  time and weather in `site/js/world-env.js`.
- People and cars are one unlit mesh (`webGL()` in `site/js/neighborhood-motion.js`), dimmed at night by
  `envB`, which is converted to linear light in `world-env3d.js` `sync()`.
- `site/js/debug.js` (`?debug=1`) exposes `OHDebug` for console tests.
- The walkable interior is `site/js/house-interior.js` with data in `site/data/interior-birchwood.js` (traced from the
  builder plan; hand fixes after tracing are listed in its `corrections`, badge names for parts of rooms in `labels`).
  Floor height and collision depend on the level the visitor is on (`levelAt`), so the floor under the top landing
  and the landing above it are both walkable. Night light in the rooms is a fill in proportion to each surface's
  colour (`interiorShader`), not an emissive colour.
