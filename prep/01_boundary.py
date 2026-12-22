"""Find the upazila that contains Bajitkhila (geoBoundaries ADM3)."""
import json
def rings(g): return [p[0] for p in (g["coordinates"] if g["type"]=="MultiPolygon" else [g["coordinates"]])]
def inside(x,y,r):
    c=False; j=len(r)-1
    for i in range(len(r)):
        a,b=r[i],r[j]
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]: c=not c
        j=i
    return c
u=json.load(open("data/raw/union.geojson"))["geometry"]; r=rings(u)[0]
cx=sum(p[0] for p in r)/len(r); cy=sum(p[1] for p in r)/len(r)
for f in json.load(open("data/raw/adm3s.geojson",encoding="utf-8"))["features"]:
    if any(inside(cx,cy,q) for q in rings(f["geometry"])):
        json.dump(f,open("data/raw/upazila.geojson","w")); p=[q for x in rings(f["geometry"]) for q in x]
        print(f["properties"]["shapeName"],len(p),"bbox",[round(v,3) for v in (min(q[0] for q in p),min(q[1] for q in p),max(q[0] for q in p),max(q[1] for q in p))])
