"""Unions whose centre lies in Sherpur Sadar, simplified for the web map."""
import json
import importlib.util as iu
def rings(g): return [p[0] for p in (g["coordinates"] if g["type"]=="MultiPolygon" else [g["coordinates"]])]
def inside(x,y,r):
    c=False; j=len(r)-1
    for i in range(len(r)):
        a,b=r[i],r[j]
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]: c=not c
        j=i
    return c
def rdp(p,e):
    if len(p)<3: return p
    (x1,y1),(x2,y2)=p[0],p[-1]; dx,dy=x2-x1,y2-y1; L=(dx*dx+dy*dy)**.5
    d=[abs(dy*(q[0]-x1)-dx*(q[1]-y1))/L if L else ((q[0]-x1)**2+(q[1]-y1)**2)**.5 for q in p[1:-1]]
    i=max(range(len(d)),key=d.__getitem__)
    return rdp(p[:i+2],e)[:-1]+rdp(p[i+1:],e) if d[i]>e else [p[0],p[-1]]
up=rings(json.load(open("data/raw/upazila.geojson"))["geometry"]); out=[]
for ln in open("data/raw/adm4full.geojson",encoding="utf-8"):
    if not ln.startswith('{ "type": "Feature"'): continue
    k=ln.find('"coordinates"'); s=ln[k:k+80].translate(str.maketrans("[],:"," "*4)).split()
    if not(89.8<float(s[1])<90.2 and 24.85<float(s[2])<25.15): continue
    f=json.loads(ln.rstrip().rstrip(",")); rs=rings(f["geometry"]); r=max(rs,key=len)
    a=cx=cy=0
    for i in range(len(r)-1):
        w=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1]; a+=w; cx+=(r[i][0]+r[i+1][0])*w; cy+=(r[i][1]+r[i+1][1])*w
    cx/=3*a; cy/=3*a
    if any(inside(cx,cy,u) for u in up):
        h=len(r)//2; s=rdp([list(map(float,q)) for q in r[:h+1]],1e-4)[:-1]+rdp([list(map(float,q)) for q in r[h:]],1e-4)
        out.append({"name":f["properties"]["shapeName"],"ring":[[round(x,5),round(y,5)] for x,y in s],"c":[round(cx,5),round(cy,5)]})
json.dump(out,open("data/raw/unions.json","w"))
print(len(out),[(o["name"],len(o["ring"])) for o in out])
