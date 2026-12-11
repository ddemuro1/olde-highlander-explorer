#!/usr/bin/env bash
# Serves site/ on a local port, takes the standard set of check screenshots (or one scene), then stops.
#   tools/check.sh                       all standard scenes
#   tools/check.sh <name> "<query>"      one scene, e.g. tools/check.sh fog "hour=21&weather=fog&view=car"
# Screenshots land in shots/; each scene prints its status figures and, when tools/baselines/ has one, how far
# it differs from the approved screenshot. Exit status 1 if any scene had a problem or differs too much.
# The standard scenes pin the neighborhood clock (t=150) so people and cars are in the same places each run.
# After an intended visual change: CHECK_UPDATE=1 tools/check.sh (saves new baselines; commit them).
set -u
cd "$(dirname "$0")/.."
port=$((20000 + RANDOM % 20000))
python3 -m http.server "$port" --bind 127.0.0.1 --directory site >/dev/null 2>&1 &
server=$!
trap 'kill $server 2>/dev/null' EXIT
for _ in $(seq 50); do curl -s -o /dev/null "http://127.0.0.1:$port/index.html" && break; sleep 0.1; done
export CHECK_URL="http://127.0.0.1:$port/index.html"
status=0
# On GitHub Actions a failed scene is tried once more (shared machines can stall the slow software renderer);
# the first attempt's reasons still show as annotations on the run.
run(){ node tools/check.js "$1" "$2" || { [ -n "${GITHUB_ACTIONS:-}" ] && echo "retrying $1" && node tools/check.js "$1" "$2"; } || status=1; }
if [ $# -ge 1 ]; then
  run "$1" "${2:-}"
else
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
  run region-car     "hour=12&view=region:3&graphics=high&t=150"
  run region-signal  "hour=8&view=region:signal:queue&graphics=high&t=150"
  run inside-great    "hour=13&view=inside:great&graphics=high&t=150"
  run inside-loft     "hour=21&view=inside:loft&graphics=high&t=150"
  run inside-basement "hour=13&view=inside:basement&graphics=high&t=150"
  run inside-club-entry "hour=13&view=inside:club-entry&graphics=high&t=150"
  run inside-club-fire  "hour=20&view=inside:club-fire&graphics=high&t=150"
  run inside-traced     "hour=13&view=inside:lot-157@great&graphics=high&t=150"
fi
exit $status
