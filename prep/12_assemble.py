"""Combine children, homes and water for one place into public/data/<place>/. Same rules as 05 and 08, for any country.
Sites are SIMULATED: real or planned childcare sites are not public. Run: python prep/12_assemble.py <place>"""
import json,math,os,random,struct,sys,numpy as np
from rasterio.warp import transform
from PIL import Image,ImageDraw
sys.path.insert(0,"prep"); from places import PLACES
key=sys.argv[1]; P=PLACES[key]; R=f"data/raw/{key}"; O=f"public/data/{key}"; os.makedirs(O,exist_ok=True); NEAR,SMALL=50,5000
load=lambda f:json.load(open(f"{R}/{f}",encoding="utf-8"))
def polys(g): return [p[0] for p in (g["coordinates"] if g["type"]=="MultiPolygon" else [g["coordinates"]])]
def inside(x,y,r):
    c=False; j=len(r)-1
    for i in range(len(r)):
        a,b=r[i],r[j]
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]: c=not c
        j=i
    return c
def wkb(h):
    b=bytes.fromhex(h); e="<" if b[0]==1 else ">"; k=struct.unpack(e+"I",b[1:5])[0]&0xff
    def rings(o):
        n=struct.unpack_from(e+"I",b,o)[0]; o+=4; q=[]
        for _ in range(n): m=struct.unpack_from(e+"I",b,o)[0]; o+=4; v=struct.unpack_from(e+f"{2*m}d",b,o); o+=16*m; q.append(list(zip(v[::2],v[1::2])))
        return q,o
    if k==3: return [rings(5)[0][0]]
    if k!=6: return []
    n=struct.unpack_from(e+"I",b,5)[0]; o=9; out=[]
    for _ in range(n): q,o=rings(o+5); out.append(q[0])
    return out
def size(r): return abs(sum(r[i][0]*r[(i+1)%len(r)][1]-r[(i+1)%len(r)][0]*r[i][1] for i in range(len(r))))/2
def middle(r):
    a=x=y=0
    for i in range(len(r)):
        (p,q),(s,t)=r[i],r[(i+1)%len(r)]; w=p*t-s*q; a+=w; x+=(p+s)*w; y+=(q+t)*w
    return (x/(3*a),y/(3*a)) if a else r[0]
def rdp(p,e):
    if len(p)<3: return p
    (x1,y1),(x2,y2)=p[0],p[-1]; dx,dy=x2-x1,y2-y1; L=(dx*dx+dy*dy)**.5
    d=[abs(dy*(q[0]-x1)-dx*(q[1]-y1))/L if L else ((q[0]-x1)**2+(q[1]-y1)**2)**.5 for q in p[1:-1]]; i=max(range(len(d)),key=d.__getitem__)
    return rdp(p[:i+2],e)[:-1]+rdp(p[i+1:],e) if d[i]>e else [p[0],p[-1]]
def thin(r): r=[tuple(q[:2]) for q in r]; r=r[:-1] if r[0]==r[-1] else r; h=len(r)//2; return rdp(r[:h+1],1e-4)[:-1]+rdp(r[h:]+r[:1],1e-4)
x0,y0,x1,y1=P["box"]; lon0,lat0=round((x0+x1)/2,1),round((y0+y1)/2,1); kx=111320*math.cos(math.radians(lat0)); ky=110574
dist=[r for f in load("district.geojson")["features"] if f["properties"]["shapeName"]==P["name"] for r in polys(f["geometry"]) if x0<middle(r)[0]<x1 and y0-.3<middle(r)[1]<y1+.3]
if os.path.exists(R+"/adm4.geojson"): parts=[(f["properties"]["shapeName"],polys(f["geometry"])) for f in load("adm4.geojson")["features"]]
else: parts=[(a["name"],wkb(a["wkb"])) for a in load("areas.json") if a["subtype"]==P["level"] and a["class"]=="land"]
U=[]
for n,rs in sorted(parts,key=lambda p:p[0]):
    big=max(rs,key=size); m=middle(big)
    if not any(inside(*m,d) for d in dist) or (P["only"] and n not in P["only"]): continue
    n=n.replace("Xã ","").replace("Phường ","") # Vietnamese for commune and ward
    for r in sorted(rs,key=size,reverse=True):
        if size(r)*kx*ky<2e5: continue # islands under 0.2 km2
        U.append({"name":n,"ring":[[round(a,5),round(b,5)] for a,b in thin(r)],"c":[round(v,5) for v in m] if r is big else None})
boxes=[(min(p[0] for p in u["ring"]),min(p[1] for p in u["ring"]),max(p[0] for p in u["ring"]),max(p[1] for p in u["ring"])) for u in U]
def area_of(x,y):
    for i,(u,b) in enumerate(zip(U,boxes)):
        if b[0]<=x<=b[2] and b[1]<=y<=b[3] and inside(x,y,u["ring"]): return i
    return -1
Z=np.load(R+"/water.npz"); H=Z["hits"]>=2; ox,oy=float(Z["ox"]),float(Z["oy"]); crs=f"EPSG:{32600+int(Z['zone'])}"; h,w=H.shape
rr,cc=np.nonzero(H); wl,wa=map(np.array,transform(crs,"EPSG:4326",list(ox+10*cc+5.),list(oy-10*rr-5.)))
wx=list((wl-lon0)*kx); wy=list((wa-lat0)*ky); drawn=[]; rows=[]
for o in load("water.json"):
    if o["subtype"] in("river","stream","canal","ocean"): continue
    for r in wkb(o["wkb"]):
        if area_of(*middle(r))<0: continue
        q=[((x-lon0)*kx,(y-lat0)*ky) for x,y in r]; A=size(q)
        e,n=transform("EPSG:4326",crs,[p[0] for p in r],[p[1] for p in r]); g=[((a-ox)/10,(oy-b)/10) for a,b in zip(e,n)]
        a0,b0=int(min(p[0] for p in g)),int(min(p[1] for p in g)); a1,b1=int(max(p[0] for p in g)),int(max(p[1] for p in g))
        if a0<0 or b0<0 or a1>=w or b1>=h: continue
        px=[(i,j) for j in range(b0,b1+1) for i in range(a0,a1+1) if inside(i+.5,j+.5,g)] or [(int(sum(p[0] for p in g)/len(g)),int(sum(p[1] for p in g)/len(g)))] if A<4e6 else []
        if px: rows.append((A,sum(bool(H[j,i]) for i,j in px),len(px)))
        if A>=SMALL: continue
        drawn.append([[round(x,6),round(y,6)] for x,y in r])
        for (a,b),(c,d) in zip(q,q[1:]+q[:1]):
            m=max(1,int(math.hypot(c-a,d-b)//10))
            for i in range(m): wx.append(a+(c-a)*i/m); wy.append(b+(d-b)*i/m)
json.dump(drawn,open(O+"/ponds.json","w"),separators=(",",":"))
chk=[{"size":n,"drawn":sum(a<=q[0]<b for q in rows),"seen":sum(a<=q[0]<b and q[1]>0 for q in rows)} for a,b,n in((0,500,"under 500 m2"),(500,1000,"500 to 1,000 m2"),(1000,5000,"1,000 to 5,000 m2"),(5000,1e12,"over 5,000 m2"))]
json.dump(chk,open(f"results/satellite-check-{key}.json","w"),indent=1); print(key,"satellite check",chk)
grid={}
for x,y in zip(wx,wy): grid.setdefault((int(x//NEAR),int(y//NEAR)),[]).append((x,y))
def near(x,y):
    a,b=int(x//NEAR),int(y//NEAR)
    return any((x-p)**2+(y-q)**2<=NEAR**2 for i in(-1,0,1) for j in(-1,0,1) for p,q in grid.get((a+i,b+j),()))
C=np.load(R+"/children.npz"); a=C["a"]; W,N,dx,dy=(float(C[k]) for k in("west","north","dx","dy")); homes={}; nh=0
for x,y,m in load("buildings.json"):
    if m<9 or area_of(x,y)<0: continue
    nh+=1; homes.setdefault((int((y-N)/dy)//2,int((x-W)/dx)//2),[]).append((near((x-lon0)*kx,(y-lat0)*ky),x,y))
cells=[]; ix={}; nob=0
for r in range(0,a.shape[0]-1,2):
    for c in range(0,a.shape[1]-1,2):
        t=float(a[r:r+2,c:c+2].sum())
        if t<=0: continue
        lon,lat=W+(c+1)*dx,N+(r+1)*dy; u=area_of(lon,lat)
        if u<0: continue
        l=homes.get((r//2,c//2),[]); nob+=not l
        f=sum(q[0] for q in l)/len(l) if l else float(near((lon-lon0)*kx,(lat-lat0)*ky))
        ix[(r//2,c//2)]=len(cells); cells.append([round((lon-lon0)*kx),round((lat-lat0)*ky),round(t*f,2),round(t*(1-f),2),u])
rnd=random.Random(2026); rural=[c for c in cells if U[c[4]]["name"] not in P["town"]]; wt=[c[2]+c[3] for c in rural]; sites=[]; tries=0
while len(sites)<P["sites"] and tries<20000:
    tries+=1; c=rnd.choices(rural,wt)[0]; l=homes.get((int((c[1]/ky+lat0-N)/dy)//2,int((c[0]/kx+lon0-W)/dx)//2))
    if not l: continue
    _,lo,la=rnd.choice(l); X,Y=(lo-lon0)*kx,(la-lat0)*ky; u=area_of(lo,la)
    if u<0 or any((X-q[0])**2+(Y-q[1])**2<300**2 for q in sites): continue
    sites.append((round(X),round(Y),u))
num={}; out=[]
for X,Y,u in sorted(sites,key=lambda q:(U[q[2]]["name"],-q[1])): n=U[u]["name"]; num[n]=num.get(n,0)+1; out.append({"id":f"{n} {num[n]}","x":X,"y":Y,"u":u})
json.dump({"origin":[lon0,lat0],"kx":kx,"ky":ky,"nearMetres":NEAR,"satelliteDates":[str(d) for d in Z["days"]],"unions":U,"cells":cells,"centres":out},open(O+"/area.json","w"),separators=(",",":"))
json.dump([[round(x,5),round(y,5),ix.get(k,-1),int(f)] for k,l in homes.items() for f,x,y in l],open(O+"/homes.json","w"),separators=(",",":"))
mask=Image.new("1",(w,h)); d=ImageDraw.Draw(mask)
for u in U: e,n=transform("EPSG:4326",crs,[p[0] for p in u["ring"]],[p[1] for p in u["ring"]]); d.polygon([((i-ox)/10,(oy-j)/10) for i,j in zip(e,n)],fill=1)
im=np.zeros((h,w,4),"uint8"); im[H&np.array(mask)]=(29,114,128,235); Image.fromarray(im).quantize(4).save(O+"/water.png",optimize=True)
lo,la=transform(crs,"EPSG:4326",[ox,ox+w*10,ox+w*10,ox],[oy,oy,oy-h*10,oy-h*10]); json.dump([[round(p,6),round(q,6)] for p,q in zip(lo,la)],open(O+"/water-corners.json","w"))
T=sum(c[2]+c[3] for c in cells); B=sum(c[2] for c in cells); print(key,"areas",len({u["name"] for u in U}),"homes",nh,"cells",len(cells),"without a building",nob,"children 1-4",round(T),"beside water",round(B),f"{100*B/T:.1f}%","sites",len(out),"small ponds",len(drawn))
