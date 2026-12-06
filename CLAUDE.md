# Olde Highlander Explorer

`site/` is the published artifact, file for file: https://claude.ai/artifact/LBxnzMWEKmsG15wuGmdpt9
(slug `9b6574b2-2115-4e44-b370-c4eae2c9f1f2`, shared publicly). Publish only the files you changed, with
`publish_files` in patch mode, `as` = the path under `site/`. When a script changes, bump its `?v=` in
`site/index.html` so browsers fetch the new copy.

## Checking changes

Before publishing anything that affects the 3D view, run `tools/check.sh` and look at the PNGs in `shots/`.
It serves `site/` locally and drives headless Chromium with software WebGL into `?check` mode
(`site/js/check-mode.js`): a scene set by URL (hour, weather, viewpoint, graphics) plus a status badge with
renderer, errors, shader errors, lit windows, cars with lights, spotlights and more. One scene:
`tools/check.sh night-car "hour=20&view=car&graphics=high"`. Parameters are documented at the top of
`check-mode.js`. Software rendering runs at about 1 frame per second, so `view=car` freezes traffic once
a car is found.

The same badge works for a person: open the artifact URL with `?check&hour=21&view=car`.

## Notes
- Night lighting lives in `site/js/world-env3d.js` (windows schedule, headlights, spotlights, spills);
  time and weather in `site/js/world-env.js`.
- `site/js/debug.js` (`?debug=1`) exposes `OHDebug` for console tests.
