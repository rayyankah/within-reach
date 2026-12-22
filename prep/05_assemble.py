"""Combine children, homes and water into public/data/sherpur/area.json.
Centres are SIMULATED: the programme's real locations are not public."""
import json, math, random, numpy as np
U=json.load(open("data/raw/unions.json")); Bd=json.load(open("data/raw/buildings.json"))
C=np.load("data/raw/children.npz"); Wt=np.load("data/raw/water.npz")
NEAR=50; lat0,lon0=25.0,90.0; kx=111320*math.cos(math.radians(lat0)); ky=110574
def inside(x,y,r):
    c=False; j=len(r)-1
    for i in range(len(r)):
        a,b=r[i],r[j]
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]: c=not c
        j=i
    return c
boxes=[(min(p[0] for p in u["ring"]),min(p[1] for p in u["ring"]),max(p[0] for p in u["ring"]),max(p[1] for p in u["ring"])) for u in U]
def union_of(x,y):
    for i,(u,b) in enumerate(zip(U,boxes)):
        if b[0]<=x<=b[2] and b[1]<=y<=b[3] and inside(x,y,u["ring"]): return i
    return -1
# UTM 45N -> lon/lat (standard series, good to well under a metre here)
def utm_inv(E,N):
    a=6378137.0;f=1/298.257223563;k0=.9996;e2=f*(2-f);ep=e2/(1-e2);x=E-500000;M=N/k0
    mu=M/(a*(1-e2/4-3*e2**2/64-5*e2**3/256));e1=(1-math.sqrt(1-e2))/(1+math.sqrt(1-e2))
    p=mu+(3*e1/2-27*e1**3/32)*np.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*np.sin(4*mu)+(151*e1**3/96)*np.sin(6*mu)
    C1=ep*np.cos(p)**2;T1=np.tan(p)**2;N1=a/np.sqrt(1-e2*np.sin(p)**2);R1=a*(1-e2)/(1-e2*np.sin(p)**2)**1.5;D=x/(N1*k0)
    lat=p-(N1*np.tan(p)/R1)*(D**2/2-(5+3*T1+10*C1-4*C1**2-9*ep)*D**4/24)
    lon=(D-(1+2*T1+C1)*D**3/6+(5-2*C1+28*T1-3*C1**2+8*ep+24*T1**2)*D**5/120)/np.cos(p)
    return np.degrees(lon)+87,np.degrees(lat)
rr,cc=np.nonzero(Wt["hits"]>=2); wl,wa=utm_inv(float(Wt["ox"])+10*cc+5,float(Wt["oy"])-10*rr-5)
wx=list((wl-lon0)*kx); wy=list((wa-lat0)*ky)
# Small ponds that OpenStreetMap volunteers drew by hand: walk along each edge every 10 m.
# Shapes of 5,000 m2 or more are left to the satellite: the biggest ones are 0 to 10% wet in its images (prep/08).
SMALL=5000
drawn=[]
for o in json.load(open("data/raw/osm_water.json")):
    for r in o["rings"]:
        if union_of(sum(p[0] for p in r)/len(r),sum(p[1] for p in r)/len(r))<0: continue
        q=[((x-lon0)*kx,(y-lat0)*ky) for x,y in r]
        if abs(sum(q[i][0]*q[(i+1)%len(q)][1]-q[(i+1)%len(q)][0]*q[i][1] for i in range(len(q))))/2>=SMALL: continue
        drawn.append([[round(x,6),round(y,6)] for x,y in r])
        for (x1,y1),(x2,y2) in zip(q,q[1:]+q[:1]):
            m=max(1,int(math.hypot(x2-x1,y2-y1)//10))
            for i in range(m): wx.append(x1+(x2-x1)*i/m); wy.append(y1+(y2-y1)*i/m)
json.dump(drawn,open("public/data/sherpur/ponds.json","w"),separators=(",",":"))
grid={}
for i,(x,y) in enumerate(zip(wx,wy)): grid.setdefault((int(x//NEAR),int(y//NEAR)),[]).append((x,y))
def near(x,y):
    a,b=int(x//NEAR),int(y//NEAR)
    return any((x-p)**2+(y-q)**2<=NEAR**2 for i in(-1,0,1) for j in(-1,0,1) for p,q in grid.get((a+i,b+j),()))
a=C["a"]; w,n,dx,dy=(float(C[k]) for k in("west","north","dx","dy"))
homes={}
for x,y,m in Bd:
    X,Y=(x-lon0)*kx,(y-lat0)*ky; homes.setdefault((int((y-n)/dy)//2,int((x-w)/dx)//2),[]).append((near(X,Y),x,y))
cells=[]; nob=0; cellix={}; per=[0.0]*len(U); raw=[0.0]*len(U)
for r in range(0,a.shape[0]-1,2):
    for c in range(0,a.shape[1]-1,2):
        blk=a[r:r+2,c:c+2]; t=float(blk.sum())
        if t<=0: continue
        lon=w+(c+1)*dx; lat=n+(r+1)*dy; u=union_of(lon,lat)
        if u<0: continue
        h=homes.get((r//2,c//2),[])
        if h: f=sum(q[0] for q in h)/len(h)
        else: nob+=1; f=float(near((lon-lon0)*kx,(lat-lat0)*ky))
        cellix[(r//2,c//2)]=len(cells); cells.append([round((lon-lon0)*kx),round((lat-lat0)*ky),round(t*f,2),round(t*(1-f),2),u]); per[u]+=t; raw[u]+=t*f
rnd=random.Random(2026); rural=[c for c in cells if U[c[4]]["name"]!="Sherpur Paurashava"]
wts=[c[2]+c[3] for c in rural]; centres=[]; tries=0
while len(centres)<178 and tries<20000:
    tries+=1; c=rnd.choices(rural,wts)[0]; h=homes.get((int((c[1]/ky+lat0-n)/dy)//2,int((c[0]/kx+lon0-w)/dx)//2))
    if not h: continue
    _,lo,la=rnd.choice(h); X,Y=(lo-lon0)*kx,(la-lat0)*ky; u=union_of(lo,la)
    if u<0 or any((X-q[0])**2+(Y-q[1])**2<300**2 for q in centres): continue
    centres.append([round(X),round(Y),u])
num={}; out=[]
for X,Y,u in sorted(centres,key=lambda q:(q[2],-q[1])): num[u]=num.get(u,0)+1; out.append({"id":f"{U[u]['name']} {num[u]}","x":X,"y":Y,"u":u})
json.dump({"origin":[lon0,lat0],"kx":kx,"ky":ky,"nearMetres":NEAR,"satelliteDates":[str(d) for d in Wt["days"]],"unions":U,"cells":cells,"centres":out},open("public/data/sherpur/area.json","w"),separators=(",",":"))
# home: lon, lat, index of its 200 m cell (-1 outside), 1 if satellite water within NEAR metres
json.dump([[round(x,5),round(y,5),cellix.get(k,-1),int(f)] for k,l in homes.items() for f,x,y in l],open("public/data/sherpur/homes.json","w"),separators=(",",":"))
T=sum(per); print(f"cells {len(cells)} (no mapped building in {nob}), children 1-4: {T:.0f}, beside water: {sum(raw):.0f} ({100*sum(raw)/T:.1f}%)")
print(f"satellite water px {len(wl)}, hand-drawn waters {len(drawn)}, centres {len(out)}, homes {len(Bd)}"); print("census 2022 check: 563865*9.97% =",round(563865*.0997),"under 5; x4/5 =",round(563865*.0997*.8))
