"""Microsoft building footprints inside Sherpur Sadar -> [lon, lat, area_m2].
The source files split at 90.00 E, which runs through the upazila, so both sides are needed."""
import gzip, re, json, math
f=json.load(open("data/raw/upazila.geojson")); g=f["geometry"]
ring=(g["coordinates"] if g["type"]=="Polygon" else g["coordinates"][0])[0]
xs=[p[0] for p in ring]; ys=[p[1] for p in ring]; W=(min(xs),min(ys),max(xs),max(ys))
def inside(x,y):
    c=False; j=len(ring)-1
    for i in range(len(ring)):
        a,b=ring[i],ring[j]
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]: c=not c
        j=i
    return c
first=re.compile(rb'\[\[\[?\s*([\d.]+),\s*([\d.]+)'); pair=re.compile(rb'\[([\d.]+),\s*([\d.]+)\]')
n=0; out=[]
for ln in (l for f in ("buildings","buildings_west") for l in gzip.open(f"data/raw/{f}.csv.gz")):
    n+=1; m=first.search(ln)
    if not m: continue
    x,y=float(m[1]),float(m[2])
    if not(W[0]<=x<=W[2] and W[1]<=y<=W[3]): continue
    p=[(float(a),float(b)) for a,b in pair.findall(ln)]
    cx=sum(q[0] for q in p)/len(p); cy=sum(q[1] for q in p)/len(p)
    if not inside(cx,cy): continue
    kx=111320*math.cos(math.radians(cy)); ky=110574
    A=abs(sum(p[i][0]*p[i+1][1]-p[i+1][0]*p[i][1] for i in range(len(p)-1)))/2*kx*ky
    out.append([round(cx,6),round(cy,6),round(A)])
json.dump(out,open("data/raw/buildings.json","w"))
a=sorted(o[2] for o in out); print("scanned",n,"in union",len(out),"median m2",a[len(a)//2] if a else None)
