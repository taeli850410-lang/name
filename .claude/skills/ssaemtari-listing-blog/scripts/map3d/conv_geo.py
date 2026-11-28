# VWorld 조회 결과(JSON 파일) → 3D 지도 입력(geo/buildings.json · roads.json · water.json)
# 사용: python3 -I conv_geo.py --out <geo폴더> --buildings <건물결과.json>... --roads <도로결과.json> [--river <한강결과.json>] [--clip 경도1,위도1,경도2,위도2]
#  - 건물: get_features layer=LT_C_SPBD (columns=gro_flo_co,buld_nm,buld_nm_dc,bd_mgt_sn, 1,000건씩 여러 쪽)
#  - 도로: layer=LT_L_MOCTLINK (columns=road_name,rd_rank_h)
#  - 하천: layer=LT_C_WKMSTRM (한강처럼 큰 하천은 결과가 커서 파일로 저장됨 → --clip 상자로 잘라 씀)
import sys, json, argparse
ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True); ap.add_argument("--buildings", nargs="+", required=True)
ap.add_argument("--roads", required=True); ap.add_argument("--river"); ap.add_argument("--clip", default="")
a = ap.parse_args()
import os
os.makedirs(a.out, exist_ok=True)
blds = []
for fn in a.buildings:
    for f in json.load(open(fn))["features"]:
        pr, g = f["properties"], f["geometry"]
        if not g: continue
        try: fl = int(pr.get("gro_flo_co") or 0)
        except ValueError: fl = 0
        polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        for poly in polys:
            blds.append({"f": fl, "n": pr.get("buld_nm") or "", "d": pr.get("buld_nm_dc") or "", "s": pr.get("bd_mgt_sn") or "",
                         "p": [[[round(x, 7), round(y, 7)] for x, y in poly[0]]]})
json.dump(blds, open(os.path.join(a.out, "buildings.json"), "w"), ensure_ascii=False)
rd = json.load(open(a.roads))
json.dump({"features": [{"properties": f["properties"], "geometry": f["geometry"]} for f in rd["features"] if f["geometry"]]},
          open(os.path.join(a.out, "roads.json"), "w"), ensure_ascii=False)
water = []
if a.river:
    BX = tuple(float(v) for v in a.clip.split(",")) if a.clip else None
    def clip(ring):  # Sutherland–Hodgman 사각형 자르기
        pts = ring[:-1] if ring[0] == ring[-1] else ring[:]
        if not BX: return pts
        def edge(pts, inside, inter):
            out = []
            for i in range(len(pts)):
                p, q = pts[i - 1], pts[i]
                if inside(q):
                    if not inside(p): out.append(inter(p, q))
                    out.append(q)
                elif inside(p): out.append(inter(p, q))
            return out
        ix = lambda x0: (lambda p, q: [x0, p[1] + (q[1] - p[1]) * (x0 - p[0]) / (q[0] - p[0])])
        iy = lambda y0: (lambda p, q: [p[0] + (q[0] - p[0]) * (y0 - p[1]) / (q[1] - p[1]), y0])
        for inside, inter in ((lambda p: p[0] >= BX[0], ix(BX[0])), (lambda p: p[0] <= BX[2], ix(BX[2])), (lambda p: p[1] >= BX[1], iy(BX[1])), (lambda p: p[1] <= BX[3], iy(BX[3]))):
            if not pts: break
            pts = edge(pts, inside, inter)
        return pts
    for f in json.load(open(a.river))["features"]:
        g = f["geometry"]
        for poly in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]):
            outer = clip(poly[0])
            if len(outer) < 3: continue
            holes = [h for h in (clip(r) for r in poly[1:]) if len(h) >= 3]
            water.append({"outer": [[round(x, 6), round(y, 6)] for x, y in outer], "holes": [[[round(x, 6), round(y, 6)] for x, y in h] for h in holes]})
json.dump(water, open(os.path.join(a.out, "water.json"), "w"))
print("buildings", len(blds), "| roads", len(rd["features"]), "| water polys", len(water))
