"""Open water seen by Sentinel-2 over Sherpur Sadar on four dates, stitched from two tiles.
A 10 m pixel counts as water when the index is positive on at least two dates."""
import json,urllib.request,numpy as np,rasterio,os
from rasterio.warp import transform_bounds
from concurrent.futures import ThreadPoolExecutor
os.environ.update(AWS_NO_SIGN_REQUEST="YES",GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR")
g=json.load(open("data/raw/upazila.geojson"))["geometry"]; r=(g["coordinates"] if g["type"]=="Polygon" else g["coordinates"][0])[0]
bb=(min(p[0] for p in r)-.003,min(p[1] for p in r)-.003,max(p[0] for p in r)+.003,max(p[1] for p in r)+.003)
def search(tile):
    q=json.dumps({"collections":["sentinel-2-l2a"],"bbox":bb,"datetime":"2025-10-15T00:00:00Z/2026-02-15T00:00:00Z","query":{"eo:cloud_cover":{"lt":3},"grid:code":{"eq":"MGRS-"+tile}},"limit":60}).encode()
    fs=json.load(urllib.request.urlopen(urllib.request.Request("https://earth-search.aws.element84.com/v1/search",data=q,headers={"Content-Type":"application/json"}),timeout=30))["features"]
    out={}; [out.setdefault(x["id"].split("_")[2],x) for x in fs]; return out
T={t:search(t) for t in("45RYH","45RZH")}
days=sorted(set(T["45RYH"])&set(T["45RZH"])); days=[days[i] for i in sorted({round(k*(len(days)-1)/3) for k in range(4)})]; print("dates",days,flush=True)
L,B,R,U=transform_bounds("EPSG:4326","EPSG:32645",*bb); L,B,R,U=[round(v/10)*10 for v in(L,B,R,U)]; H,W=int((U-B)/10),int((R-L)/10)
def rd(a):
    day,t,k=a; out=np.zeros((H,W),"float32")
    with rasterio.open(T[t][day]["assets"][k]["href"]) as s:
        assert s.crs.to_epsg()==32645
        c0=int((L-s.transform.c)/10); r0=int((s.transform.f-U)/10)
        a0,a1=max(c0,0),min(c0+W,s.width); b0,b1=max(r0,0),min(r0+H,s.height)
        if a1>a0 and b1>b0: out[b0-r0:b1-r0,a0-c0:a1-c0]=s.read(1,window=((b0,b1),(a0,a1)))
    return out
jobs=[(d,t,k) for d in days for t in T for k in("green","nir")]
with ThreadPoolExecutor(8) as p: got=dict(zip(jobs,p.map(rd,jobs)))
hits=np.zeros((H,W),int); seen=np.zeros((H,W),int)
for d in days:
    b={k:np.where(got[d,"45RZH",k]>0,got[d,"45RZH",k],got[d,"45RYH",k]) for k in("green","nir")}
    ok=(b["green"]>0)&(b["nir"]>0); seen+=ok; hits+=ok&(b["green"]>b["nir"])
np.savez("data/raw/water.npz",hits=hits,ox=L,oy=U,days=np.array(days))
print((H,W),"pixels never seen",int((seen==0).sum()),"water px by dates",[int((hits>=k).sum()) for k in(1,2,3,4)])
