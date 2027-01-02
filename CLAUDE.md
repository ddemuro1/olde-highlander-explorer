# Olde Highlander Explorer

`site/` is the published artifact, file for file: https://claude.ai/artifact/LBxnzMWEKmsG15wuGmdpt9
(slug `9b6574b2-2115-4e44-b370-c4eae2c9f1f2`, shared publicly, so publishes need `shared_live: "public"` and
`artifact_title: "Olde Highlander Explorer"`). GitHub: https://github.com/ddemuro1/olde-highlander-explorer

## Publishing

0. Note the artifact's version (`get_artifact`): it is the `base_version` for step 2, so a publish made by
   someone else in the meantime is rejected instead of overwritten.
1. `node tools/release.js`: stamps every script and stylesheet in `site/index.html` with `?v=<content hash>`
   (never edit those by hand) and prints the files that differ from the `live` branch, as a `files=[...]`
   list ready for `publish_files`.
2. Commit, then `publish_files` in patch mode with that list (`as` = path under `site/`).
3. `git push`, then `node tools/release.js --mark`: pushes HEAD to both `live` and `main`.

The `live` branch always marks the commit that is on the artifact, and `main` follows it, so GitHub and the
artifact stay in step. Start new work from `main`. `release.js` refuses to run on a checkout that lacks commits
from either branch: merge them first. Never force-push `live` or `main`.

## Checking changes

Before publishing anything that affects the 3D view, run `tools/check.sh` and look at the PNGs in `shots/`.
It serves `site/` locally and drives headless Chromium with software WebGL into `?check` mode
(`site/js/check-mode.js`): a scene set by URL (hour, weather, viewpoint, graphics, pinned clock `t`) plus a
status badge with renderer, errors, shader errors, lit windows, cars with lights, spotlights and more.
One scene: `tools/check.sh night-car "hour=20&view=car&graphics=high&t=150"`. Parameters are documented at
the top of `check-mode.js`. Software rendering paints about 1 frame per second, so `check.js` skips painting
the frames before the screenshots (everything else in them runs; `CHECK_HOLD=0` paints them all). `CHECK_JOBS` (default 2) is how
many scenes `check.sh` runs at once; all 38 take about 7 minutes on four cores.

`check.js` pins the page's date (`CHECK_DATE`, default 2026-10-10 noon Central), so sun, moon, season and calendar don't
drift. Each scene saves `shots/<name>.png` (the whole page, to look at) and `shots/<name>.3d.png` (the 3D picture alone
without map text, 640x400); the latter is compared with the approved one in `tools/baselines/`, and the run fails when it differs (mean
difference or number of changed blocks over the limit). After an intended visual change, `CHECK_UPDATE=1 tools/check.sh`
saves new baselines: look at them, then commit them with the change. Changes to the interface alone don't show in the
baselines.

GitHub Actions (`.github/workflows/check.yml`) runs on every push except `live` and `main` (they only ever receive
commits already pushed on a branch). `tools/check-plan.js` compares the branch with `live` and picks the scenes the changed files
can affect (everything when a shared file changed; "Run workflow" on GitHub always runs all), split across up to twelve machines
(`CHECK_ONLY=day,use-tap`). When adding a site file, give it a rule there only if it can't affect other scenes. A `walking` job runs
`check-traced-enter.js`, `check-traced-reach.js` (fails under 90% of any floor), `pickleball-shots.js` and `table-tennis-sim.js --check`. Errors and
baseline differences fail the run; the screenshots are attached as `check-shots-<n>`.

The same badge works for a person: open the artifact URL with `?check&hour=21&view=car`.

## Primary source

`sources/OH251_CD.pdf` (gitignored: builder-copyrighted and personal, so it stays out of the public repo; copy it back
into `sources/` in a fresh checkout) is the Tim O'Brien Homes **construction set** for Lot 251 Birchwood, 11/19/2026,
19 sheets: G-0.00 cover, G-0.10 schedules, A-1.00 foundation, A-2.00 first floor, A-2.50 second floor, A-3.00 roof,
A-4.00/4.50 elevations, E-1.00 to E-2.50 electrical, D-* details. It supersedes the 8/12/2026 builder set the interior was
traced from. The 12/1/2026 set (`sources/OH251_CD_CB1_CLOUDS.pdf`, same sheets with revisions clouded; also gitignored) is newer: the basement
follows its A-1.00 and E-1.00. Check ceilings, vaults, roof shapes and dimensions against it before guessing, and update the
estimated items in `site/js/sources.js` when it settles them.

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
- The Lot 251 basement has three designs on top of the plan's shell: "As built" / "Lightly finished" (default) / "Fully finished" (the main one, key `bar`) / "Alternate finish" (key `full`), "Play" / "Movie",
  and five views plus room labels, in a panel shown only in the basement. Each design has its own config (walls, furniture, materials, lights, labels):
  `site/data/basement-light.js` (the bar layout's zones with furniture only, nothing on the walls; `screen.style:'rail'` is a low baby-gate rail), `basement-finished.js` and `basement-bar.js` (the main finished layout; it takes the bath, fort, colors and lining from
  `basement-finished.js`, so a change there shows in both); its storage room, booth, cabinet niche, exercise room, gear closet and drywall ceilings are its own: `storageRoom`, `booth`, `niche`, `gym`, `gear`, `soffits`; what they share (cameras, light levels, the 8 ft duct height `ductClear` worked out from the 9 ft pour, the plan's outlets, pipes)
  is in `basement-shared.js`. `site/js/basement-design.js` (`BasementDesign`) draws them, one pair of groups (room, ceiling) per design. Plan walls, columns,
  windows, ducts, mechanicals and ceiling-light positions stay in `interior-birchwood-levels.js`; plan x = basement x + 12.
  `house-interior.js` draws the basement into batches of its own, lit by `litMaterial` (up to 22 local lamps, no sun; a lamp in one of a design's closed
  `rooms` lights only that room), so ceiling and posts can be swapped and the overview can hide the house above. The bath rough-in and the solid under-stair
  are a batch of their own (`lower.unfinished`), hidden by a design with a `fort`. Doors are two batches (shut, open) toggled with F
  (`basement:door:<id>`; `BasementDesign.setDoors(true)` opens all). Design walls, doors and furniture block walking (`solids()`) but never trap someone
  already inside one. Check mode: `view=inside:basement-overview|couch|pingpong|stairs|snackbar`, `&basement=asbuilt|light|full|bar[,movie][,nolabels]`.
- The clubhouse interior is `site/js/clubhouse-interior.js` (`ClubhouseInterior`): estimated from seven interior photos, no floor
  plan, so the restrooms, hall, utility closet and all depths are inferred. It is laid out in the exterior's own (u,v) feet (the
  frame `drawAmenityStructures` in `site/js/amenities.js` uses), on the same footprint. The exterior's walls, roofs and glass are
  flagged `clubShell` there and hidden by `ClubhouseInterior.sync` while the visitor is inside; the entry portico, terrace canopy
  and fixtures stay. Window positions in `amenities.js` follow the interior's. Spots for check mode are `ClubhouseInterior.spots`
  (`view=inside:club-entry`, `club-fire`, `club-kitchen`, `club-pool`, `club-golf`, ...).
- Pickleball is `site/js/pickleball.js`: engine (`Pickleball.match`, feet and seconds, deterministic given its
  `random`), renderer and dialog. `node tools/pickleball-sim.js` plays it headless against a scripted player
  (`--assist full|partial|off`, `--skill pro|club|rookie` for the scripted player, `--cpu rookie|club|pro|elite|all`
  and `--style allcourt|banger|dinker` for the opponent, `--scoring`/`--length` for the match format, `--mode practice`
  to test serves, `--format doubles` for doubles) and reports rally
  lengths, timing grades, serve grades, how points end and how well the early read (the meter shown from the
  opponent's hit) predicted contact; use it to check gameplay tuning before publishing.
  Doubles (`format:'doubles'`, the dialog's Doubles mode): players 0 and 2 are the person and the AI partner, 1 and 3 the
  opponents (`team` = index%2). `ball.hitter` is the team, `ball.by` the player, `ball.owner` who should take it (`firstToBall()`:
  whoever gets there first, the forehand down the middle; the opponents re-check in flight). Every AI player runs `aiTurn()`.
  Serving: `serverPlayer`, `serverNumber` (games start at 0-0-2) and `right[team]` (who is in the right court; the serving team
  swaps when it scores). Team play: partners slide together toward the ball and keep one net plan (the person's partner
  follows their depth); `call()` puts "Mine!"/"Yours!"/"Switch!" over a player (`state.calls`); a lob straight over one
  player goes to the partner (the switch); `poach()` lets a net player take a high ball meant for its partner; doubles
  targeting in `aiTurn()` aims at the middle, at a player caught in mid-court, or lobs over a pair at the net. The sim
  reports these counts (`state.teamPlay`).
  Doubles gameplay: `callBall()` (C key, RB, the touch Call button) is the person's "Mine!"/"Yours!" (a lob over them makes it a switch;
  `b.called` stops poaches). A hard drive between players at the net starts a hand battle (`b.battle` counts the hard shots): every
  timing window is a quarter shorter (`quick()`), and the AI counters at the body or blocks soft. A drive from the back into a player at
  the net is walled (blocked, or punched at the hitter's feet). The serving team earns the net with a good third or fifth shot drop.
  Balance comes from `doublesError` ([partner, opponents] unforced-error scale, with `rookieDoublesError` and `doublesErrorFloor`) and
  `doublesReach` and `doublesMatch` (perfect shots are matched more often in doubles): club about 54%, rookie about 50%, pro about 61% (pro was
  57% before heavy balls and sitters); seeds vary by about 4 points.
  In doubles each team has a man and a woman (`p.figure` 'f' for players 2 and 3: visor, ponytail, skort, narrower shoulders; drawing only).
  `placePlayers()` re-plants the animation's feet under each player at every serve, and the pose never lets a foot sit further from the
  hip than the leg reaches, so legs never stretch.
  Adaptive opponent: `scoutShot()` keeps decaying counts of the person's shots (side, kind, at the net; `state.scout`, about the last
  dozen), and `habits()` reads them once six are seen (match mode only). A noticed habit makes a wrong anticipation guess lean the habitual
  way, a lob habit keeps the net player deeper and quicker to turn, a dink habit gets attacked more, a drive habit gets soft resets, and a
  net rusher gets lobbed. `gamePlans` (steady, pressure, soft, lobs, backhand, angles) multiply the style's weights; `playStyle(team)`
  builds the opponents' effective style (the partner keeps its own). `reviewPlan()` after every point records points won per plan
  (`state.aiPlan.record`) and changes a plan that lost 3 of its last 4 (or, restless, after 7) to the best-scoring other one, how readily
  set by `adapt` per level; a change or a noticed habit shows as `state.aiNote` (drawn by `aiNote()` near the top). The sim prints the plan
  record; tests reach it through `engine.scouting`. Scouting carries over between matches in one session.
  Opponent tuning lives in `levels` and `styles` at the top of the engine; a matching scripted player and level
  should win about half its points (see the balance numbers below).
  The Pace setting (`picklePaces`) only scales the renderer's clock, so the engine and these tools are unaffected.
  `node tools/pickleball-shots.js` checks the flight model (spin lands on target, bounces, net clearance) and
  the special shots (third-shot drop, reset, around the post, Erne), plus scoring formats, serve sides and
  momentum, the early read (meter before a key, full power from its gold mark) and the footwork animation (planted feet,
  no crossing on a shuffle, split-step); run it after touching the physics, the rules or the animation.
  Gets: `findStance()` offers a lunge (`stance.lunge`) when no set stance is in time: it stops `assists[].lunge` feet short at
  running pace with `lungeArm` extra reach, stays provisional until 0.45 s before contact (a set stance replaces it), and costs a
  weaker, attackable reply and a short recovery (`p.lungeUntil`). Running back on a lob over the person (`ball.over`: landing 1.5+ ft
  behind them) picks a chase stance when sprinting, when already backing up (`p.vy<-3`), when no set stance is in time, or when the set
  stance is 5+ ft back (also without assist): the body faces the back fence (`p.chaseUntil`) and the shot is a tweener (low) or flick
  (`special`, a high deep lob back). The AI runs a bounced lob over it down the same way and plays one too when turned (`trick` in
  `aiTurn()`, counted in `state.shotPlay.tricks`). Every trick sets `state.trick` {by, kind, at, clean} and signals 'trick'. Drawing
  only: a gold swoosh along the paddle's path, afterimages (`trickTrail`), a flash with sparks at contact and the name popping up
  (`trickFx()`). The dialog slows play as a chaser reaches the ball and after the contact (`trickSlowMotion()`), zooms toward a dive or
  trick while slow (`view.zoom`), and for a clean trick or a diving save runs bullet time once a rally: play freezes for `spinTime` while
  `orbitCamera()` circles the player (`view.orbit`, painted backdrop, letterbox; the camera never stands where a court corner is behind it).
  Diving saves and Ernes set `state.trick` too (kind 'dive'/'erne': flash, "DIVING SAVE!"/"ERNE!", and a swoosh from the paddle's real
  path, `paddleHist`). Anime style on all of them (`animeFx()`, screen space): flickering focus lines toward the player (lighter during
  a dive's flight and as a chaser reaches the ball, full in bullet time), one inverted impact frame at a clean contact, and a manga
  burst behind the name.
  After a point the ball keeps going (`deadBall()`: bounces, rolls, the net and fences), and a ball into the net shakes it
  (`state.netHit`, drawn in `net()`). Balance: club/club full about 52%, partial about 48%, off about 58%, rookie/rookie about 51%, pro/pro about 50% (sim seeds 3, 7, 11, 19).
  The scripted player lobs 12% of its deep shots wherever the opponent stands, so lob tuning shows up in these numbers.
  Heavy balls and sitters: a perfect shot owes a weak reply (`replyQuality` 'weak') unless the receiver matches it (`levels[].match`,
  halved against a perfect topspin drive dipping at the feet of a player at the back); a matched reply is a heavy ball (`b.heavy`), and
  the AI also strikes one unprompted at `match`×1. Against a heavy ball the person's windows shrink (`quick()`), and anything less than
  perfect is no longer a strong reply. A weak AI reply floats up as a sitter (`b.sitter`: gold trail, wider window); a clean drive, slice
  or smash on it is a put-away (`special` 'putaway': faster, less reach for the AI, more misses). The sim reports these counts
  (`state.shotPlay`). Level error rates were lowered by a quarter (club by more) to pay for the person's new edge.
  Around the post: the AI plays sharp-angle dinks (`tactic` 'angle', shown as "Sharp angle") that carry wide of the post; `runsWide()`
  sends the person's stance out there (any shot but a lob, `wideReach` extra reach), and `widePoint()`/`aroundPost()` wait for a contact
  wide enough for the shot to pass outside the post and land in. Lobs: a lob landing 3+ ft behind its taker sets `ball.over`; the AI then
  decides once (`b.smashSpot`) whether it can get under the ball before it drops to smash height at its backpedal pace, after a reaction
  delay that grows with the lob's quality (`b.lobQuality`: perfect 1, good .55, poor .15). If it can, the overhead on the run is a controlled drive; if not, it retreats behind the bounce, can't
  volley on the run, and scrambles (a defensive lob back or a weak reply). Kitchen: while a volley is on, `footwork()` sets `anim.guard`
  and keeps every foot 0.42 ft behind the kitchen line (the shoe tip reaches about 0.3 ft past the foot point); the pose honours it too.
  Player animation: `footwork()` in the engine plants and steps the feet (`p.anim`, drawing only, never affects play) and
  `PickleballPose` builds the rig from it. `p.anim.gaze` is what the head follows (the ball in play), `p.anim.turn` turns
  the whole body (walking back between points, `walkBack()`), and `p.react` is the reaction to the last point. `node tools/pickleball-frames.js [--only shuffle,sprint]` renders frame strips of
  scripted movements and strokes (full and tapped drives, backhand, volley, dink, slice, lob, smash, stretched, late, early, recovery steps, the serve
  sequence, a dive with its get-up, the Erne, head tracking, reactions, walking back between points, the doubles woman, a lunge, a tweener and a flick)
  from two cameras to `shots/pickleball-frames.png`; look at it after changing either.
  Drawing the figure is `athlete()` in the renderer: limbs are tapered `capsule()`s drawn by `chain()` in two passes (a dark outline, then
  the fill with a highlight on the lit side) so joints never show seams; parts are ordered by depth (far leg, back arm and paddle, torso,
  head, front arm). Shirt, shorts and accents come from the kit; `paddleColors` gives each player a paddle face.
  Line review: a point decided by a bounce within 4 inches of a line (`state.lineCall`, set in `finish()` from `state.landing`, which
  records the deciding `line`, `margin`, `stroke` and `hitter`; a winner that clipped the line or a ball just out) gets a ball-tracking
  review in place of the replay: `court.review()` draws a virtual court with its own camera, flying from an overview of the shot to a
  close-up past the mark looking back up the line, leaves the ball's mark (exactly a radius across the line) and calls IN ("Touched the
  line" or "In by") or OUT ("Out by", inches). Timing is `reviewTimes`; the dialog builds the flight from the kept replay frames
  (`startReview()`). About 3% of points get one (the sim prints `line reviews`).
  Scenery: `pickleballScenery()` renders the real 3D map behind the court from each game camera's own spot, looking down
  courts[0] from its south baseline (clubhouse, pool, playground and pond ahead, the second court to the left). It renders in
  the frame of the court's surface (the map lays the court on a slope; `courtPlane()` fits it with rays), with the same lens
  (`cameraFocal` is swapped for the render), so the game's flat court lies exactly over its 3D twin. The court fence and nets
  are flagged `courtShell` in `amenities.js` (1: fence and this court's net; 2: the second court's net, hidden only from the
  sideline camera) and hidden while it renders; the game draws its own fences where the real ones are (`pad`, `farFence`,
  `sideFence`). It re-renders about 3 times a second between points (or every twelve times its cost, if longer) and about once a second
  during a rally, only while the ball travels away from the person (`sceneryCalm()`, `scenery.due()`), so walkers and cars keep
  moving without a render ever holding up a frame while the ball comes at them; the dialog draws every frame;
  the court canvas's night dimming is lifted off it (`WorldEnv3D.canvasBrightness()`), and court lights wash the paving after
  dark. If the render fails, the painted stand-in comes back.
  The crowd (`fans`, `crowd()`, drawing only): three neighbors on a bench by each net post and five standing behind the far fence (the
  background leaves its fence out of `fanBoxes()` and `draw()` puts it back over them). Heads follow the ball; `crowdMood(state)` picks the
  reaction from state alone (cheer and stand for a won highlight or the match, applause, a groan after a long rally lost, "ooh" at a close
  landing, leaning in on a long rally), and `crowdBusy()` keeps the dialog drawing while they react. Sounds: paddle hits are louder with
  pace and every ball sound is panned and distance-filtered by where the ball is (`activitySound(name,level,pan,nearness)`); the crowd
  gasps at dives and gets, groans at long rallies lost, and a dead ball rattles the fence (`'fence'` event). Replays slow further around
  the deciding hit (`replay.keyAt`).
  Dives: the engine signals 'dive', 'diveLand' (the body touches down) and 'diveSave', and keeps `state.diveAt`, `diveSavedAt`,
  `diveSavedBy` (drawing and sound only). The dialog runs live slow motion while anyone is in the air (`diveSlowMotion()`, down
  to 38%, only the clock fed to the engine, like Pace) and jolts on the landing (hit-stop, shake, thud, rumble). The renderer
  draws a superman layout (both arms ahead), a longer flight with a skip on landing, speed lines, afterimages (`diveFx.trail`,
  `athlete(...,ghost)`), a dust burst with flying grit and scuff marks that fade over about 3 s (`diveFx.skids`). The crowd
  leans in during a dive and jumps up for a near-team save (`crowdMood`); replays slow down around a dive too (`replay.diveAt`).
- Table tennis in the Lot 251 basement: `site/js/table-tennis.js` is the engine (`TableTennis.match`, feet and seconds,
  deterministic given its `random`, no page access); `site/js/table-tennis-game.js` (`TableTennisGame`) draws it and has the
  controls, sound and loop. F at the table opens it (not in "As built", not in Classic graphics), or the
  Games menu (`startTableTennis()` in `activities.js`: goes to the basement, switches "As built" to the default design);
  `node tools/table-tennis-menu.js` clicks through that. Modeled on the idea of Rockstar's
  game, with original names and art: four spins on four buttons, hold to charge, the stick aims while holding, the swing meets the
  ball by itself, and answering a spin with the same one is the strong reply. Timing is a bonus only: letting go of the spin within
  `perfectBefore` of contact is "Perfect" (`perfectAfter`: just late still fills the meter); serves are let go in `serveSweet`.
  Shift/Q/LT with a spin is a soft shot (short), a charged shot at a ball above `smashZ` is a smash (weak replies float: `beaten` in
  `strike()`), and Space/RT arms a focus shot, paid from `p.focus` (`focusCost`) when it is hit; the game slows its clock for it, the
  engine doesn't know. One game or best of three (`bestOf`). The opponent uses all of it (`time`, `soft`, `focus` in `levels`).
  Engine: every shot is solved for a landing spot, spin and flight time (`solve()`, `solveServe()`), then flown by the same
  integrator, so `predict()` is exact. 'left' and 'right' are as the person sees them for both players. Rallies end through `balance` (how
  far the feet were from the spot, `stretch`), the scatter in `strike()`, and wear after 14 hits. The opponent notices a spin used too
  often (`habit`) and reads, waits and stands for it, which is what keeps one spin from winning: recheck with `--spin` after tuning,
  and `--time 0`/`--time 1`/`--style soft|plain` (never timed wins about 47%, always about 75%; only soft shots must lose).
  Drawing: `BasementDesign.matchRoom()` takes the furnished table away (each design's table is a batch of its own) and hides the house
  above; the match adds one group to `gpuCache.scene` and renders it with its own camera, while `draw3D()` returns early. Moving things
  use `movingMaterial` (the basement's lamps, lit where they stand). `pingpong.match` in a design's data is how far the table shifts
  for a match, so both ends have about 6 ft. The camera's near plane (4.2 ft) leaves out furniture behind the person.
  `node tools/table-tennis-sim.js` tests the physics and plays scripted people against each level (`--check` tests only, in CI; `--spin right`
  forces one spin; run `--cpu easy|normal|hard` side by side). `node tools/table-tennis-shots.js [--design bar] [--size 390x844 --touch]`
  plays it in the real room with real key presses and saves `shots/tt-*.png`.
  The match camera stands above the ceiling (`camZ`; `matchRoom()` hides it), so the person rarely covers the ball; when they do they turn
  see-through and a `ghost` ball is drawn over them.
  Lunges: `tryLunge()` throws a player who holds a shot at a ball just out of reach (`lungeExtra`, less for a smash or focus shot); `lunges` (3) a
  game each, one back for winning a rally of `lungeRally` hits; the reply is weak and getting up takes `lungeUp`. The gold bars under the
  focus meters count them. Soft shot after soft shot is read and attacked (`habit.soft`), or lunges would make soft-only play win.
  The players are `site/js/table-tennis-figure.js` (`TableTennisFigure`): `pose()` (joints from the engine's state, drawing only), `footwork()`
  (planted feet, crossing over, split step, lunge), and `make()`: one skinned body per player (16 bones), sculpted from distance functions
  when the match opens and colored per vertex (no image files). `strokes` holds the load, path and finish of each stroke, the racket always
  meets the ball exactly; reactions after points, the towel after a long rally. `movingMaterial` supports skinning. Look at
  `node tools/table-tennis-frames.js [--only top,lunge] [--view back|front|side|both]` (shots/table-tennis-frames.png, about 5 s) after any change; it
  also prints the racket's distance from the ball at contact (must be 0).
  Not built yet: opponents with styles, spectators, music, replays.
- Pool life is `site/js/pool-life.js` (`PoolLife.draw`, called from `drawNeighborhoodActivity` in `residents.js` next to the
  pool ripples, so it is in the 3D view and the pickleball scenery). It draws lap swimmers, neighbors chatting in the water,
  inner tubes, a two-player shoot-around at each pool hoop, kids under the splash-pad shower and down the slide, a cannonball
  jumper, loungers on the chairs and people at the tables. The splash pad's shower pours and its floor jets pulse; the jet spots
  are a guess. There is no lifeguard at this pool. Everything is a function of the activity clock. `PoolLife.busy()` (0 to 1)
  comes from WorldEnv: open about 9:30 to 20:30, empty in rain or snow or with snow on the ground (so auto weather in winter
  keeps it empty), and thinner on cloudy days and in the morning and evening. Placement comes from `amenityModel` (pool rings,
  `poolProps`, chairs, tables); `PoolLife.layout` shows what it derived. Past 230 ft the figures are simplified.
  The playground is there too (`PoolLife.playground`, called before the activity check): a kid on the belt swing (a pendulum
  from the top beam) with a parent pushing at the back of each swing, and a kid on an 8-second loop down the slide, round to the
  ladder, up, across the bridge and down again. The belt swing is drawn only there (not in `amenities.js`), so it hangs still
  when the activity is off or after hours (about 8:30 to 20:00, no rain or snow falling). Kids wear coats when there is snow
  cover.
  Neighbors play doubles on the second court (`PoolLife.courtGame`): a looping timeline of 48 points built from a seeded
  stream (`buildPoints()`; `PoolLife.courtPoints` to inspect), each a drop serve, a deep return, a third-shot drop, dinks and
  the odd speed-up, ending in the net, out or a winner, with a dead ball and a walk back to serve. Court frame: u across
  (0-20 ft), v along (0-44), net at 22. Nobody but the hitter moves faster than 11 ft/s. Same hours as the playground, not
  with snow cover. Hidden whenever the pickleball game renders its scenery (`hideCourtShell`), so only one game is on at a time.
- Talking neighbors: personas are in `site/data/neighbors.js` (all fictional), tied to walker groups in `residents.js`
  by their `persona` field; `site/js/neighbors.js` runs the talk panel. Replies come from the artifact's `sample`
  capability (the viewer's Claude) when it is granted, otherwise from the written lines; `?check` never calls Claude.
  `view=talk:<persona>` opens a conversation in check mode. The artifact must declare `{sample:{}}` for AI replies.
  Every other walker on foot is talkable too: `makeNeighbor()` in `site/data/neighbor-traits.js` builds a persona from
  a hash of its walker group (`seed`, or the group id), so each person stays the same between visits. Cyclists only wave.
  Voices: the talk panel's Voice switch (off until the visitor turns it on) reads lines aloud with the `tts` capability
  (declare `{sample:{},tts:{}}`); each persona's `voices`/`rate` pick the voice, generated ones by hash. `tts` is offered
  only to viewers inside the owner's organization on desktop Chrome-type browsers; everyone else reads the text.
- What neighbors know about the time of year and Oconomowoc is `site/data/local-calendar.js`: seasons and recurring
  events by month (worded "usually", so they stay true), plus dated news items that show only near their dates. Dated
  items need refreshing every month or two (sources are listed at the top of the file); past ones can be deleted.
- Every detached neighborhood home is walkable (about 142 houses): the 11 lots in `tools/lot-plans.json` whose plan is confirmed, and all the others as a **stand-in**
  (`entry.guessed`): the plan the catalog shows on the lot, from the right builder (Villas = Harbor Homes, Estates = Tim O'Brien, per the community site map). The badge tells the visitor
  the lot's real model is unknown. Plans in `traced-plans.js` are the documented ones plus the catalog's (`extra` list in `tools/build_traced_data.py`). Townhomes: a paired building is walkable when both units have a traced plan that fits its half (`townUnits`). Not yet walkable: the other townhomes, condos, and lots with no home drawn (12-15, 164, 181, future residential).
  The documented houses have a walkable ground floor
  from `site/js/traced-interiors.js` (`TracedInteriors`). Its data, `site/data/traced-plans.js`, is generated by `tools/build_traced_data.py`
  from `plans/traced/*.json`, which `tools/trace_plan_image.py` traces from the public builder floor-plan images that `tools/fetch_plans.py`
  downloads into the gitignored `sources/plans/` (`plans/REPORT.md` lists each plan's scale tier). Lot 251 is never handled by it. Walls,
  windows (gaps in the outer wall), a front door and a closed garage door, and for the two-story plans (Bradford, Catalina, Harrington, Sheridan) a second floor reached by a stair ramp (`tools/detect_stairs.py` finds the flight on both floor images; only straight flights are modelled, so a stair it gets wrong goes in `STAIR_OVERRIDES` in `tools/build_traced_data.py`; the floors share one page frame). Floors are finished by nearest room label (a guess by room type); doorways (gaps in the traced walls) get a header and an open leaf; a few fixtures are placed only in rooms enclosed by walls (open-plan Harbor rooms get none), and `vetFixtures` drops any that would cut off reach; no furniture beyond that. `view=inside:lot-<n>@stair` and `@landing` stand at the foot and head of the stair.
  A lot is walkable only when `home.name` equals the documented plan; the exterior faces are flagged `homeShell:<lot>` and hidden inside.
  `node tools/check-traced-reach.js` floods each house from its front door (all 11 reach 95-99% of the ground floor and the four two-story plans 96-97% of the upper floor, every labelled room included);
  `node tools/check-traced-enter.js` walks in from outside each front door with walk.js's real `canWalkTo` and solids (the reach check starts inside the door, so it cannot catch a house that is blocked from outside:
  walk.js builds its solids once at spawn from `home.outline` for catalog homes, so `ownsRing` must match `outline` as well as `ring`, and the door's approach strip is open ground in `canWalk`); all 172 must pass.
  The exterior's front door must be where the interior opens: `profile.door` (door centre in the garage-at-x=0 frame, from `tools/build_traced_data.py`) reaches `drawNeighborHome` and the hand-drawn
  Maple/Alpine (`drawAdjacentHome`, which otherwise keep their own size) through `neighborhood-homes.js`; a door the plan puts inside the garage's span falls back to beside the garage. Lowering graphics (Light) does not switch the interiors off; Classic does.
  check mode: `view=inside:lot-<n>` or `view=inside:lot-<n>@<room label>`.
