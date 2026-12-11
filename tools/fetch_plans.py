#!/usr/bin/env python3
"""Fetch the builders' public floor-plan images for Olde Highlander into sources/plans/ (gitignored) and write
tools/plan-sources.json, the tracked manifest: where every image came from, its hash, and how the builder drew it.

  python3 tools/fetch_plans.py            fetch what the manifest lacks (or whose hash changed), rewrite the manifest
  python3 tools/fetch_plans.py --list     only list the plans each builder publishes
  python3 tools/fetch_plans.py tob harbor restrict to one builder

Builders
  tob     Tim O'Brien Homes (Estates). One page per plan; each floor is an <img class="panzoom__content">.
  harbor  Harbor Homes (Villas, Towns, Reserve). The plan page embeds a `floorplans` list; every "base" entry is one
          floor, served from the anewgo CDN, with the builder's garagePosition (which side the garage is drawn on).

Images are the builders' marketing material: they stay out of the repo (sources/plans/ is gitignored), like the
construction-set PDF. Nothing here touches Lot 251's own data: stock Birchwood is fetched only as an accuracy fixture
(role "fixture"), never as a plan to build.
Needs curl (it follows the session's proxy settings). Standard library only otherwise.
"""
import hashlib, html, json, os, re, subprocess, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'sources', 'plans')
MANIFEST = os.path.join(ROOT, 'tools', 'plan-sources.json')
TOB = 'https://www.timobrienhomes.com/new-homes/wi/milwaukee/oconomowoc/olde-highlander/'
HARBOR = 'https://harborhomeswi.com/communities/wi/oconomowoc/olde-highlander/'
HARBOR_CDN = 'https://anewgocdn.us/fetch/asset/app/harborhomes/images/floorplans/'   # /media/ serves an "IMAGE NOT FOUND" 200
FIXTURES = {('tob', 'birchwood')}      # Lot 251's plan: kept only to measure tracer accuracy


def curl(url, out=None):
    cmd = ['curl', '-sS', '-L', '--max-time', '90', '-A', 'plan-fetch/1.0']
    cmd += ['-o', out] if out else []
    r = subprocess.run(cmd + [url], capture_output=True)
    if r.returncode:
        raise RuntimeError('curl failed for %s: %s' % (url, r.stderr.decode()[:200]))
    return None if out else r.stdout.decode('utf8', 'ignore')


def check_image(path, url):
    """The CDN answers 200 with a placeholder picture for paths it doesn't know, so look at what came back."""
    data = open(path, 'rb').read()
    if len(data) < 8000 or data[:8].startswith(b'<') or data[:5] == b'<?xml':
        raise RuntimeError('not an image (%d bytes): %s' % (len(data), url))
    from PIL import Image
    im = Image.open(path)
    im.load()
    if min(im.size) < 300:
        raise RuntimeError('image too small %s: %s' % (im.size, url))
    return data


def flight(text):
    """Harbor pages are Next.js: their data sits in escaped JSON strings."""
    return html.unescape(text).replace('\\"', '"').replace('\\\\', '\\')


def tob_plans():
    page = html.unescape(curl(TOB))
    slugs = sorted(set(re.findall(r'olde-highlander/([a-z]+)/"', page)) - {'olde'})
    plans = []
    for slug in slugs:
        text = html.unescape(curl(TOB + slug + '/'))
        imgs = re.findall(r'class="panzoom__content"\s+src="([^"]+)"', text)
        labels = [re.sub(r'\s+', ' ', x).strip() for x in re.findall(r'aria-selected="[a-z]+">\s*([^<]+?)\s*</button>', text)]
        sq = re.search(r'([\d,]{4,6})\s*(?:sq|Sq|SQ)', text)
        floors = [{'floor': i + 1, 'label': labels[i] if i < len(labels) else 'Floor %d' % (i + 1), 'url': u}
                  for i, u in enumerate(imgs)]
        plans.append({'builder': 'tob', 'slug': slug, 'name': slug.capitalize(), 'page': TOB + slug + '/',
                      'sqft': int(sq.group(1).replace(',', '')) if sq else None, 'floors': floors})
    return plans


def harbor_plans():
    page = flight(curl(HARBOR[:-1]))
    slugs = sorted(set(re.findall(r'/communities/wi/oconomowoc/olde-highlander/plan/([a-z0-9-]+)', page)))
    plans = []
    for slug in slugs:
        text = flight(curl(HARBOR + 'plan/' + slug))
        i = text.find('"floorplans":[{"alternate"')
        if i < 0:
            plans.append({'builder': 'harbor', 'slug': slug, 'name': slug.capitalize(), 'page': HARBOR + 'plan/' + slug, 'floors': []})
            continue
        depth, j = 0, text.index('[', i)
        for k in range(j, len(text)):                       # the matching ] of the floorplans array
            depth += text[k] == '['
            depth -= text[k] == ']'
            if depth == 0:
                break
        items = json.loads(text[j:k + 1])
        floors = [{'floor': it['fnum'], 'label': it['name'], 'url': HARBOR_CDN + it['src']}
                  for it in items if it.get('base') and it.get('src')]
        gp = re.search(r'"garagePosition":"([A-Z]+)"', text)
        mir = re.search(r'"svgMirroring":(true|false)', text)
        plans.append({'builder': 'harbor', 'slug': slug, 'name': slug.capitalize(), 'page': HARBOR + 'plan/' + slug,
                      'garagePosition': gp.group(1) if gp else None, 'svgMirroring': mir.group(1) == 'true' if mir else None,
                      'floors': sorted(floors, key=lambda f: f['floor'])})
    return plans


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    which = args or ['tob', 'harbor']
    plans = []
    if 'tob' in which: plans += tob_plans()
    if 'harbor' in which: plans += harbor_plans()
    if '--list' in sys.argv:
        for p in plans:
            print('%-7s %-12s %d floor image(s)%s' % (p['builder'], p['slug'], len(p['floors']),
                  '  garage ' + p['garagePosition'] if p.get('garagePosition') else ''))
        return
    old = {}
    if os.path.exists(MANIFEST):
        for p in json.load(open(MANIFEST))['plans']:
            old[(p['builder'], p['slug'])] = p
    for p in plans:
        key = (p['builder'], p['slug'])
        p['role'] = 'fixture' if key in FIXTURES else 'plan'
        for f in p['floors']:
            ext = os.path.splitext(f['url'].split('?')[0])[1].lower() or '.png'
            rel = 'sources/plans/%s/%s-%d%s' % (p['builder'], p['slug'], f['floor'], ext)
            dest = os.path.join(ROOT, rel)
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            prev = next((g for g in old.get(key, {}).get('floors', []) if g['url'] == f['url']), None)
            if not (prev and os.path.exists(dest) and hashlib.sha256(open(dest, 'rb').read()).hexdigest() == prev.get('sha256')):
                curl(f['url'], dest)
            data = check_image(dest, f['url'])
            f.update(file=rel, sha256=hashlib.sha256(data).hexdigest(), bytes=len(data))
    seen = {}
    for p in plans:                      # two different plans never share a picture; if they do, the CDN served a stand-in
        for f in p['floors']:
            other = seen.setdefault(f['sha256'], (p['slug'], f['floor']))
            if other != (p['slug'], f['floor']):
                sys.exit('identical images for %s floor %d and %s floor %d (%s): refusing to write the manifest' %
                         (p['slug'], f['floor'], other[0], other[1], f['url']))
    manifest = {'note': 'Public marketing floor plans from the builders. Images are not committed (sources/plans/ is gitignored); '
                        'python3 tools/fetch_plans.py re-fetches them and checks the hashes. Role "fixture" = accuracy test only.',
                'plans': sorted(plans, key=lambda p: (p['builder'], p['slug']))}
    json.dump(manifest, open(MANIFEST, 'w'), indent=1)
    n = sum(len(p['floors']) for p in plans)
    print('manifest: %d plans, %d images -> tools/plan-sources.json' % (len(plans), n))


if __name__ == '__main__':
    main()
