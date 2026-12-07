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

## Notes
- Night lighting lives in `site/js/world-env3d.js` (windows schedule, headlights, spotlights, spills);
  time and weather in `site/js/world-env.js`.
- People and cars are one unlit mesh (`webGL()` in `site/js/neighborhood-motion.js`), dimmed at night by
  `envB`, which is converted to linear light in `world-env3d.js` `sync()`.
- `site/js/debug.js` (`?debug=1`) exposes `OHDebug` for console tests.
- Regional traffic beyond the neighborhood: `site/js/region-traffic.js` draws instanced vehicles and people
  whose positions the vertex shader reads from a route texture (no per-frame CPU work). Routes come from
  `site/data/traffic-network.js`, generated from the OpenStreetMap roads by `node tools/build-traffic.js`
  (rerun it whenever `surroundings.js` changes; `--svg file.svg` draws the routes for checking). Directions,
  lanes, speeds and volumes are estimates by road class. Check views: `view=region:<n>` (a highway car),
  `region:truck:<n>`, `region:walker:<n>`, or any orbit view with `cam=x,y,distance,azimuth,pitch`.
- Traffic signals are inferred by the build tool (major roads crossing, at least one secondary or bigger;
  timings estimated). Routes through a signal are simulated on the CPU instead (`simStep` in
  `region-traffic.js`: car-following per lane, stopping at red and yellow), so queues form; about 0.4 ms a frame.
  `view=region:signal:<n>` looks along the n-th nearest approach, `region:signal:queue` the longest queue.
- The Lot 251 exterior follows the 11/19/2026 construction set (A-3.00 roof plan, A-4.00/A-4.50 elevations).
  `birchwoodMassing` in `site/js/scene-assets.js` lists the roof as gable blocks in plan feet (outline with
  overhangs, enclosed body, ridge, pitch): the roof is the highest block at each point, clipped exactly, and
  `render3d.js` raises every wall to the roof above it (gable ends, the one-storey primary wing) plus the
  second-floor walls that stand back over lower roofs. Openings per wall are in `exterior3D.openings`, keyed
  by `G.house` edge. The porch is 2 ft deeper with a 3/12 roof per Change Order #6.
- The Lot 251 Birchwood interior (all three floors) is `site/js/house-interior.js`. First-floor walls are in
  `site/data/interior-birchwood.js`; the second floor and basement are in `site/data/interior-birchwood-levels.js`,
  which `tools/build_levels.py` generates from the plan PDF (`tools/trace_plan.py` traces and grids its sheets).
  Finishes, cabinets, fixtures and furniture are in `site/js/interior-design.js`. In check mode,
  `view=inside:<spot>` stands inside the house (spots are listed in `HouseInterior.spots`).
  Add `&interior` to walk the whole house first (a flood fill from the front porch with the walker's own
  collision and floor rules): the badge and `stats().reach` give rooms reached, doors passed and floor jumps, and
  failures count as errors. The `inside-great` scene runs it. Hand fixes to traced walls are listed in the data's
  `corrections`.
