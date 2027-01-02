#!/usr/bin/env bash
# Serves site/ on a local port, takes the standard set of check screenshots (or one scene), then stops.
#   tools/check.sh                       all standard scenes
#   tools/check.sh <name> "<query>"      one scene, e.g. tools/check.sh fog "hour=21&weather=fog&view=car"
# Screenshots land in shots/; each scene prints its status figures and, when tools/baselines/ has one, how far
# it differs from the approved screenshot. Exit status 1 if any scene had a problem or differs too much.
# The standard scenes pin the neighborhood clock (t=150) so people and cars are in the same places each run.
# After an intended visual change: CHECK_UPDATE=1 tools/check.sh (saves new baselines; commit them).
# CHECK_JOBS=2 (default) is how many scenes run at once; each prints its results when it is done.
# With a graphics card: CHECK_GPU=1 tools/check.sh (much faster; differences from the baselines only warn).
set -u
cd "$(dirname "$0")/.."
port=$((20000 + RANDOM % 20000))
python3 -m http.server "$port" --bind 127.0.0.1 --directory site >/dev/null 2>&1 &
server=$!
out=$(mktemp -d)
trap 'kill $server 2>/dev/null; rm -rf "$out"' EXIT
jobs=${CHECK_JOBS:-2}; pids=""
exec 3>&1
for _ in $(seq 50); do curl -s -o /dev/null "http://127.0.0.1:$port/index.html" && break; sleep 0.1; done
export CHECK_URL="http://127.0.0.1:$port/index.html"
status=0
# On GitHub Actions a failed scene is tried once more (shared machines can stall the slow software renderer);
# the first attempt's reasons still show as annotations on the run.
# CHECK_SHARD=2/6 runs every sixth standard scene, starting with the second. CHECK_ONLY=day,use-tap runs those of the
# standard scenes (CI passes the ones tools/check-plan.js picks for the change).
shard=${CHECK_SHARD:-1/1}; scene=0
run(){
  if [ -n "${standard:-}" ]; then
    if [ -n "${CHECK_ONLY:-}" ]; then case ",$CHECK_ONLY," in *",$1,"*) ;; *) return 0;; esac; fi
    scene=$((scene+1)); [ $(( (scene-1) % ${shard#*/} + 1 )) -eq ${shard%/*} ] || return 0
    ran=1
  fi
  while [ "$(jobs -rp | grep -cv "^$server$")" -ge "$jobs" ]; do sleep 0.2; done
  scene_check "$1" "$2" > "$out/$1.txt" 2>&1 &
  pids="$pids $!"
}
scene_check(){
  trap - EXIT
  node tools/check.js "$1" "$2" || { [ -n "${GITHUB_ACTIONS:-}" ] && echo "retrying $1" && node tools/check.js "$1" "$2"; }
  local result=$?
  { echo "== $1"; cat "$out/$1.txt"; } >&3
  return $result
}
if [ $# -ge 1 ]; then
  run "$1" "${2:-}"
else
  standard=1
  run night-street   "hour=22&view=walk:home&graphics=high&t=150"
  run night-car      "hour=20&view=car&graphics=high&t=150"
  run night-overview "hour=19&view=orbit:orbitNeighborhood&graphics=high&t=150"
  run rain-car       "hour=21&weather=rain&view=car&graphics=high&t=150"
  run late-night     "hour=1&view=orbit:orbitNeighborhood&graphics=high&t=150"
  run day            "hour=13&view=walk:home&graphics=high&t=150"
  run talk-day       "hour=13&view=talk:priya&graphics=high&t=150"
  # Regional traffic (region-traffic.js): Highway 16 from above at night and by day, a close look at one car, and
  # the longest queue at a traffic signal in the morning rush.
  run region-night   "hour=20.5&view=orbit:orbitNeighborhood&cam=1900,-250,1800,-140,14&graphics=high&t=150"
  run region-day     "hour=13&view=orbit:orbitNeighborhood&cam=1900,-250,1800,-140,14&graphics=high&t=150"
  run club-outside   "hour=15&view=orbit:orbitNeighborhood&cam=-350,975,170,-150,24&graphics=high&t=150"
  run parkway-west   "hour=13&view=orbit:orbitNeighborhood&cam=-1900,3350,460,-160,38&graphics=high&t=150"
  run region-car     "hour=12&view=region:3&graphics=high&t=150"
  run region-signal  "hour=8&view=region:signal:queue&graphics=high&t=150"
  run inside-great    "hour=13&view=inside:great&graphics=high&t=150"
  run inside-loft     "hour=21&view=inside:loft&graphics=high&t=150"
  run inside-basement "hour=13&view=inside:basement&graphics=high&t=150"
  # The basement designs (basement-design.js): overview with the ceiling off, views in all four modes, both lighting modes.
  run basement-overview "hour=13&view=inside:basement-overview&graphics=high&t=150"
  run basement-movie    "hour=20&view=inside:basement-couch&basement=light,movie&graphics=high&t=150"
  run basement-pingpong "hour=13&view=inside:basement-pingpong&graphics=high&t=150"
  run basement-asbuilt  "hour=13&view=inside:basement-stairs&basement=asbuilt&graphics=high&t=150"
  run finished-overview "hour=13&view=inside:basement-overview&basement=full&graphics=high&t=150"
  run finished-movie    "hour=20&view=inside:basement-couch&basement=full,movie&graphics=high&t=150"
  run finished-snackbar "hour=13&view=inside:basement-snackbar&basement=full&graphics=high&t=150"
  run finished-stairs   "hour=13&view=inside:basement-stairs&basement=full&graphics=high&t=150"
  run finished-bar-overview "hour=13&view=inside:basement-overview&basement=bar&graphics=high&t=150"
  run finished-bar-lounge   "hour=13&view=inside:basement-pingpong&basement=bar&graphics=high&t=150"
  run finished-bar-stairs   "hour=13&view=inside:basement-stairs&basement=bar&graphics=high&t=150"
  run finished-bar-movie    "hour=20&view=inside:basement-snackbar&basement=bar,movie&graphics=high&t=150"
  run inside-club-entry "hour=13&view=inside:club-entry&graphics=high&t=150"
  run inside-club-fire  "hour=20&view=inside:club-fire&graphics=high&t=150"
  run inside-traced     "hour=13&view=inside:lot-157@great&graphics=high&t=150"
  run inside-town       "hour=13&view=inside:lot-201@great&graphics=high&t=150"
  run inside-town-front "hour=13&view=inside:lot-103&graphics=high&t=150"
  # Things in the house you can use (house-fixtures.js): each scene stands near one, uses it and looks at it.
  run use-tv          "hour=20&view=inside:great&from=52,17.6&dist=9&use=great-room-tv&graphics=high&t=150"
  run use-bedroom-tv  "hour=21&view=inside:primary&from=20,7&dist=8&use=primary-bedroom-tv&graphics=high&t=150"
  run use-shower      "hour=13&view=inside:primaryBath&from=16.5,23.6&dist=4.2&use=primary-shower&graphics=high&t=150"
  run use-tap         "hour=13&view=inside:primaryBath&from=16,20.9&dist=2.8&use=primary-bath-sink-1&graphics=high&t=150"
  run use-beverage    "hour=13&view=inside:kitchen&from=42.1,21&dist=3.4&use=beverage-fridge&graphics=high&t=150"
  run use-tub         "hour=13&view=inside:hallBath&from=27.3,18.4&dist=3.4&use=hall-shower&graphics=high&t=150"
  [ -n "${ran:-}" ] || { echo "no scene matched CHECK_ONLY=${CHECK_ONLY:-} CHECK_SHARD=$shard"; status=1; }
fi
for pid in $pids; do wait "$pid" || status=1; done
exit $status
