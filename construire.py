"""Construit bus-nantes.html à partir de modele.html.

Télécharge :
  - le GTFS Naolib (lignes, arrêts, lignes desservant chaque arrêt, tracés de secours) ;
  - le GTFS Zenbus (noms des lignes et arrêts suivis en GPS) ;
  - les tracés réels des lignes depuis OpenStreetMap (API Overpass).
Usage : python construire.py   (à relancer quand le réseau change)
"""
import base64, csv, hashlib, io, json, math, os, sys, urllib.parse, urllib.request, zipfile, datetime, collections

ICI = os.path.dirname(os.path.abspath(__file__))
NAOLIB = "https://www.data.gouv.fr/api/1/datasets/r/65bdd7e4-a8e7-4a54-893a-808e71c34d68"
ZENBUS = "https://zenbus.net/gtfs/static/download.zip?dataset=tan"
OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
CACHE_OSM = os.path.join(ICI, "cache-osm.json")
REQUETE_OSM = ('[out:json][timeout:180];relation["type"="route"]["route"~"^(bus|tram|ferry)$"]'
               '["network"~"Naolib|TAN",i](47.05,-1.85,47.40,-1.30);out geom;')
UA = {"User-Agent": "bus-nantes-perso/2.0"}


def http(url, data=None):
    print("Téléchargement", url.split("?")[0])
    req = urllib.request.Request(url, data=data, headers=UA)
    with urllib.request.urlopen(req, timeout=300) as r:
        return r.read()


def osm_lignes():
    """Tracés OSM : essaie chaque serveur Overpass, sinon reprend la dernière copie locale."""
    corps = urllib.parse.urlencode({"data": REQUETE_OSM}).encode()
    for url in OVERPASS:
        try:
            d = json.loads(http(url, corps))
            if len(d.get("elements", [])) > 50:
                open(CACHE_OSM, "w", encoding="utf-8").write(json.dumps(d))
                return d
            print("  réponse incomplète :", d.get("remark", "")[:120])
        except Exception as ex:
            print("  échec :", ex)
    if os.path.exists(CACHE_OSM):
        print("  -> utilisation de la copie locale", CACHE_OSM)
        return json.load(open(CACHE_OSM, encoding="utf-8"))
    raise RuntimeError("aucun serveur Overpass disponible")


NB_JOURS = 8


def services_actifs(z, jours):
    """Services de circulation actifs pour chaque date (calendar + calendar_dates)."""
    noms = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
    actifs = {j: set() for j in jours}
    try:
        for c in lire(z, "calendar.txt"):
            deb = datetime.datetime.strptime(c["start_date"], "%Y%m%d").date()
            fin = datetime.datetime.strptime(c["end_date"], "%Y%m%d").date()
            for j in jours:
                if deb <= j <= fin and c[noms[j.weekday()]] == "1":
                    actifs[j].add(c["service_id"])
    except KeyError:
        pass
    for c in lire(z, "calendar_dates.txt"):
        j = datetime.datetime.strptime(c["date"], "%Y%m%d").date()
        if j in actifs:
            (actifs[j].add if c["exception_type"] == "1" else actifs[j].discard)(c["service_id"])
    return actifs


def lire(z, nom):
    return csv.DictReader(io.TextIOWrapper(z.open(nom), "utf-8-sig"))


def court(i):
    return i.rsplit(":", 1)[-1]


def simplifier(pts, tol=4.0):
    """Douglas-Peucker en mètres sur une liste de (lat, lon)."""
    if len(pts) < 3:
        return pts
    lat0 = math.radians(pts[0][0])
    xy = [(p[1] * 111320 * math.cos(lat0), p[0] * 110540) for p in pts]
    garde = [False] * len(pts)
    garde[0] = garde[-1] = True
    pile = [(0, len(pts) - 1)]
    while pile:
        a, b = pile.pop()
        (x1, y1), (x2, y2) = xy[a], xy[b]
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy) or 1e-9
        dmax, imax = 0, -1
        for i in range(a + 1, b):
            x, y = xy[i]
            d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / L
            if d > dmax:
                dmax, imax = d, i
        if dmax > tol:
            garde[imax] = True
            pile += [(a, imax), (imax, b)]
    return [p for p, g in zip(pts, garde) if g]


def encoder(pts):
    """Coordonnées en entiers 1e-5, en différences successives (plus compact)."""
    out, plat, plon = [], 0, 0
    for la, lo in pts:
        ia, io_ = round(la * 1e5), round(lo * 1e5)
        out += [ia - plat, io_ - plon]
        plat, plon = ia, io_
    return out


def chainer(ways):
    """Assemble les chemins d'une relation OSM en polylignes continues."""
    segs, cur = [], None
    for w in ways:
        if cur is None:
            cur = list(w)
            continue
        if cur[-1] == w[0]:
            cur += w[1:]
        elif cur[-1] == w[-1]:
            cur += w[-2::-1]
        elif cur[0] == w[-1] and len(segs) == 0 and len(cur) == len(ways[0]):
            cur = list(w) + cur[1:]
        elif cur[0] == w[0] and len(cur) == len(ways[0]):
            cur = cur[::-1] + w[1:]
        else:
            segs.append(cur)
            cur = list(w)
    if cur:
        segs.append(cur)
    return [s for s in segs if len(s) >= 2]


def main():
    zn = zipfile.ZipFile(io.BytesIO(http(NAOLIB)))
    routes, num = {}, {}
    for r in lire(zn, "routes.txt"):
        num[r["route_id"]] = court(r["route_id"])
        routes[court(r["route_id"])] = [r["route_short_name"], r["route_color"] or "555555",
                                        r["route_text_color"] or "ffffff", int(r["route_type"] or 3),
                                        int(r.get("route_sort_order") or 999)]
    nom2id = {v[0]: k for k, v in routes.items()}

    stations, idx, quais = [], {}, {}
    arrets = list(lire(zn, "stops.txt"))
    for s in arrets:
        if s["location_type"] == "1":
            idx[s["stop_id"]] = len(stations)
            stations.append([s["stop_name"], round(float(s["stop_lat"]), 5), round(float(s["stop_lon"]), 5), []])
    for s in arrets:
        if s["location_type"] in ("", "0"):
            p = s["parent_station"] or s["stop_id"]
            if p not in idx:
                idx[p] = len(stations)
                stations.append([s["stop_name"], round(float(s["stop_lat"]), 5), round(float(s["stop_lon"]), 5), []])
            quais[court(s["stop_id"])] = [idx[p], round(float(s["stop_lat"]), 5), round(float(s["stop_lon"]), 5)]

    trip_info, route_shapes = {}, collections.defaultdict(set)
    tetes = collections.defaultdict(collections.Counter)
    for t in lire(zn, "trips.txt"):
        r = num[t["route_id"]]
        trip_info[t["trip_id"]] = (r, int(t.get("direction_id") or 0), t["service_id"])
        tetes[(r, int(t.get("direction_id") or 0))][t["trip_headsign"]] += 1
        if t["shape_id"]:
            route_shapes[r].add(t["shape_id"])
    jours = [datetime.date.today() + datetime.timedelta(days=i - 1) for i in range(NB_JOURS)]  # dès la veille : après minuit, la soirée continue
    actifs = services_actifs(zn, jours)

    print("Lecture des horaires (lignes par arrêt, derniers départs)…")
    desserte = collections.defaultdict(set)
    sens_quai = collections.defaultdict(collections.Counter)
    dern, buf, cur = {}, [], [None]

    def vider():
        if buf:
            fin = max(b[0] for b in buf)  # pas de départ au terminus
            r, d, s = trip_info[cur[0]]
            for seq, st_i, mins in buf:
                if seq != fin:
                    k = (st_i, r, d, s)
                    if mins > dern.get(k, -1):
                        dern[k] = mins
        buf.clear()

    for st in lire(zn, "stop_times.txt"):
        if st["trip_id"] != cur[0]:
            vider()
            cur[0] = st["trip_id"]
        q = quais.get(court(st["stop_id"]))
        ti = trip_info.get(st["trip_id"])
        if q and ti:
            desserte[q[0]].add(ti[0])
            sens_quai[(court(st["stop_id"]), ti[0])][ti[1]] += 1
            if st["departure_time"] and st.get("pickup_type", "0") in ("", "0"):
                h, mi, _ = st["departure_time"].split(":")
                buf.append((int(st["stop_sequence"]), q[0], int(h) * 60 + int(mi)))
    vider()
    par_ligne = collections.defaultdict(dict)
    for (st_i, r, d, s), m in dern.items():
        par_ligne[(st_i, r, d)][s] = m
    derniers = collections.defaultdict(list)
    for (st_i, r, d), svc in par_ligne.items():
        jourm = [max([m for s, m in svc.items() if s in actifs[j]], default=-1) for j in jours]
        if any(m >= 0 for m in jourm):
            derniers[st_i].append([r, d, jourm])
    entetes = {f"{r}|{d}": c.most_common(1)[0][0] for (r, d), c in tetes.items()}
    qd = collections.defaultdict(dict)
    for (qid, r), c in sens_quai.items():
        qd[qid][r] = c.most_common(1)[0][0]
    for i, rs in desserte.items():
        stations[i][3] = sorted(rs, key=lambda r: (routes[r][4], routes[r][0]))

    # Tracés de secours (GTFS : arrêt à arrêt)
    pts = collections.defaultdict(list)
    for p in lire(zn, "shapes.txt"):
        pts[p["shape_id"]].append((int(p["shape_pt_sequence"]), float(p["shape_pt_lat"]), float(p["shape_pt_lon"])))
    traces_gtfs = {}
    for r, shs in route_shapes.items():
        traces_gtfs[r] = [[(la, lo) for _, la, lo in sorted(pts[s])] for s in shs if s in pts]

    # Tracés réels OpenStreetMap
    traces, source = collections.defaultdict(list), {}
    try:
        osm = osm_lignes()
        rels = sorted(osm["elements"], key=lambda e: 0 if "naolib" in e["tags"].get("network", "").lower() else 1)
        for e in rels:
            ref = e["tags"].get("ref", "").strip()
            r = nom2id.get(ref)
            if not r:
                continue
            net = "naolib" if "naolib" in e["tags"].get("network", "").lower() else "tan"
            if source.setdefault(r, net) != net:
                continue  # une relation Naolib (plus récente) existe déjà
            ways = [[(g["lat"], g["lon"]) for g in m["geometry"]] for m in e.get("members", [])
                    if m["type"] == "way" and m.get("role", "") in ("", "forward", "backward") and m.get("geometry")]
            for seg in chainer(ways):
                traces[r].append(seg)
    except Exception as ex:
        print("OpenStreetMap indisponible, tracés officiels seulement :", ex)
    osm_n = len(traces)
    for r, shs in traces_gtfs.items():
        if r not in traces:
            traces[r] = shs
    lignes = {r: [encoder(simplifier(s)) for s in segs] for r, segs in traces.items()}

    zz = zipfile.ZipFile(io.BytesIO(http(ZENBUS)))
    zroutes = {r["route_id"]: [r["route_short_name"], r.get("route_color") or "", r.get("route_text_color") or ""]
               for r in lire(zz, "routes.txt")}
    zstops = {s["stop_id"]: s["stop_name"] for s in lire(zz, "stops.txt")}

    data = {"R": routes, "S": stations, "Q": quais, "T": lignes, "ZR": zroutes, "ZS": zstops,
            "D": {"debut": jours[0].isoformat(), "s": derniers}, "H": entetes, "QD": qd,
            "osm": sorted(source), "date": datetime.date.today().strftime("%d/%m/%Y")}
    js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    modele = open(os.path.join(ICI, "modele.html"), encoding="utf-8").read()
    sortie = os.path.join(ICI, "bus-nantes.html")
    page = modele.replace("/*DATA*/null", js)
    # empreinte du script intégré pour la politique de sécurité (CSP) : seul ce script peut s'exécuter
    debut = page.index("<script>") + len("<script>"); fin = page.index("</script>", debut)
    empreinte = base64.b64encode(hashlib.sha256(page[debut:fin].encode("utf-8")).digest()).decode()
    page = page.replace("__HASH_SCRIPT__", empreinte)
    open(sortie, "w", encoding="utf-8", newline="\n").write(page)
    print(f"OK : {len(routes)} lignes ({osm_n} avec tracé OpenStreetMap), {len(stations)} arrêts, "
          f"{len(quais)} quais -> {sortie} ({os.path.getsize(sortie)//1024} Ko)")


if __name__ == "__main__":
    sys.exit(main())
