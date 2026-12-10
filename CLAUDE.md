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

## Primary source

`sources/OH251_CD.pdf` (gitignored: builder-copyrighted and personal, so it stays out of the public repo; copy it back
into `sources/` in a fresh checkout) is the Tim O'Brien Homes **construction set** for Lot 251 Birchwood, 11/19/2026,
19 sheets: G-0.00 cover, G-0.10 schedules, A-1.00 foundation, A-2.00 first floor, A-2.50 second floor, A-3.00 roof,
A-4.00/4.50 elevations, E-1.00 to E-2.50 electrical, D-* details. It supersedes the 8/12/2026 builder set the interior was
traced from. Check ceilings, vaults, roof shapes and dimensions against it before guessing, and update the
estimated items in `site/js/sources.js` when it settles them.

## Notes
- Night lighting lives in `site/js/world-env3d.js` (windows schedule, headlights, spotlights, spills);
  time and weather in `site/js/world-env.js`.
- People and cars are one unlit mesh (`webGL()` in `site/js/neighborhood-motion.js`), dimmed at night by
  `envB`, which is converted to linear light in `world-env3d.js` `sync()`.
- `site/js/debug.js` (`?debug=1`) exposes `OHDebug` for console tests.
- The Lot 251 Birchwood interior (all three floors) is `site/js/house-interior.js`. First-floor walls are in
  `site/data/interior-birchwood.js`; the second floor and basement are in `site/data/interior-birchwood-levels.js`,
  which `tools/build_levels.py` generates from the plan PDF (`tools/trace_plan.py` traces and grids its sheets).
  Finishes, cabinets, fixtures and furniture are in `site/js/interior-design.js`. In check mode,
  `view=inside:<spot>` stands inside the house (spots are listed in `HouseInterior.spots`).
  `house-interior.js` is plan-agnostic: `HouseInterior.create(model)` builds one interior from a model package, and
  `HouseInterior` is the instance for `InteriorRegistry.forLot(251)`. A package (shape documented in
  `site/js/interior-registry.js`) bundles the generated plan data, the design layer, the site placement and everything
  hand-tuned for one plan: corrections to the trace, sloped ceilings, named areas, check-mode spots. For Birchwood that
  is `site/js/interior-model-birchwood.js`; keep plan-specific numbers there, never in the renderer.
- The clubhouse interior is `site/js/clubhouse-interior.js` (`ClubhouseInterior`): estimated from seven interior photos, no floor
  plan, so the restrooms, hall, utility closet and all depths are inferred. It is laid out in the exterior's own (u,v) feet (the
  frame `drawAmenityStructures` in `site/js/amenities.js` uses), on the same footprint. The exterior's walls, roofs and glass are
  flagged `clubShell` there and hidden by `ClubhouseInterior.sync` while the visitor is inside; the entry portico, terrace canopy
  and fixtures stay. Window positions in `amenities.js` follow the interior's. Spots for check mode are `ClubhouseInterior.spots`
  (`view=inside:club-entry`, `club-fire`, `club-kitchen`, `club-pool`, `club-golf`, ...).
- Every detached neighborhood home is walkable (about 142 houses): the 11 lots in `tools/lot-plans.json` whose plan is confirmed, and all the others as a **stand-in**
  (`entry.guessed`): the plan the catalog shows on the lot, from the right builder (Villas = Harbor Homes, Estates = Tim O'Brien, per the community site map). The badge tells the visitor
  the lot's real model is unknown. Plans in `traced-plans.js` are the documented ones plus the catalog's (`extra` list in `tools/build_traced_data.py`). Not yet walkable: townhomes, condos, and lots with no home drawn (12-15, 164, 181, future residential).
  The documented houses have a walkable ground floor
  from `site/js/traced-interiors.js` (`TracedInteriors`). Its data, `site/data/traced-plans.js`, is generated by `tools/build_traced_data.py`
  from `plans/traced/*.json`, which `tools/trace_plan_image.py` traces from the public builder floor-plan images that `tools/fetch_plans.py`
  downloads into the gitignored `sources/plans/` (`plans/REPORT.md` lists each plan's scale tier). Lot 251 is never handled by it. Walls,
  windows (gaps in the outer wall), a front door and a closed garage door, and for the two-story plans (Bradford, Catalina, Harrington, Sheridan) a second floor reached by a stair ramp (`tools/detect_stairs.py` finds the flight on both floor images; the floors share one page frame). Floors are finished by nearest room label (a guess by room type); doorways (gaps in the traced walls) get a header and an open leaf; a few fixtures are placed only in rooms enclosed by walls (open-plan Harbor rooms get none), and `vetFixtures` drops any that would cut off reach; no furniture beyond that. `view=inside:lot-<n>@stair` and `@landing` stand at the foot and head of the stair.
  A lot is walkable only when `home.name` equals the documented plan; the exterior faces are flagged `homeShell:<lot>` and hidden inside.
  `node tools/check-traced-reach.js` floods each house from its front door (all 11 reach 95-99% of the ground floor and the four two-story plans 96-97% of the upper floor, every labelled room included);
  check mode: `view=inside:lot-<n>` or `view=inside:lot-<n>@<room label>`.
