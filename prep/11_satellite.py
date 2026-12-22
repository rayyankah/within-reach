"""Children aged 1-4 (WorldPop) and open water seen by Sentinel-2, for one place.
A 10 m pixel counts as water when the index is positive on at least two of four clear dates. Run: python prep/11_satellite.py <place> <children|water>"""
import json,os,sys,time,urllib.request,numpy as np,rasterio
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_origin
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0,"prep"); from places import PLACES
os.environ.update(AWS_NO_SIGN_REQUEST="YES",GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",GDAL_HTTP_MAX_RETRY="4",GDAL_HTTP_RETRY_DELAY="2",VSI_CACHE="TRUE",GDAL_HTTP_CONNECTTIMEOUT="15",GDAL_HTTP_LOW_SPEED_TIME="20",GDAL_HTTP_LOW_SPEED_LIMIT="2000")
key,what=sys.argv[1:3]; p=PLACES[key]; bb=p["box"]; D=f"data/raw/{key}"; t0=time.time()
if what=="children":
    u=f"data/raw/{p['wp']}_t01.tif" # downloaded from data.worldpop.org, AgeSex_structures R2025A, ages 1-4
    with rasterio.open(u) as s:
        w=from_bounds(*bb,s.transform).round_offsets().round_lengths(); a=s.read(1,window=w).astype("float32"); a=np.where((a==s.nodata)|(a<0)|~np.isfinite(a),0,a); q=s.window_transform(w)
    np.savez(D+"/children.npz",a=a,west=q.c,north=q.f,dx=q.a,dy=q.e); print(key,a.shape,"children 1-4 in the box",round(float(a.sum())),round(time.time()-t0),"s"); sys.exit()
def post(b): return json.load(urllib.request.urlopen(urllib.request.Request("https://earth-search.aws.element84.com/v1/search",data=json.dumps(b).encode(),headers={"Content-Type":"application/json"}),timeout=40))["features"]
fs=[]
for a,b in(("2025-10","2026-01"),("2026-01","2026-04"),("2026-04","2026-07"),("2026-07","2026-10"),("2026-10","2026-12")):
    fs+=post({"collections":["sentinel-2-l2a"],"bbox":bb,"datetime":f"{a}-01T00:00:00Z/{b}-01T00:00:00Z","query":{"eo:cloud_cover":{"lt":35}},"limit":100})
from rasterio.features import rasterize
grid=from_origin(bb[0],bb[3],(bb[2]-bb[0])/60,(bb[3]-bb[1])/60); days={}
for f in fs: days.setdefault(f["properties"]["datetime"][:10],[]).append(f)
ok=[]
for d,l in days.items():
    cover=rasterize([f["geometry"] for f in l],(60,60),transform=grid).mean()
    if cover>.97: ok.append((np.mean([f["properties"]["eo:cloud_cover"] for f in l]),d))
ok.sort(); pick=[]
for cl,d in ok: # clearest first, at least 25 days apart
    if all(abs((np.datetime64(d)-np.datetime64(e)).astype(int))>=25 for e in pick): pick.append(d)
    if len(pick)==4: break
pick.sort(); print(key,"clear days",len(ok),"picked",[(d,round(next(c for c,e in ok if e==d),1)) for d in pick],flush=True)
zone=int((bb[0]+180)//6)+1; crs=f"EPSG:{32600+zone}"; L,B,R,U=[round(v/10)*10 for v in transform_bounds("EPSG:4326",crs,*bb)]; W,H=int((R-L)/10),int((U-B)/10); T=from_origin(L,U,10,10)
def rd(j):
    href,near=j
    with rasterio.open(href) as s,WarpedVRT(s,crs=crs,transform=T,width=W,height=H,resampling=rasterio.enums.Resampling.nearest,nodata=0) as v: return v.read(1)
hits=np.zeros((H,W),"uint8"); seen=np.zeros((H,W),"uint8")
for d in pick:
    part=f"{D}/{d}.npz" # each date is kept, so a broken connection does not start everything again
    if os.path.exists(part): z=np.load(part); seen+=z["good"]; hits+=z["wet"]; print(key,d,"from disk"); continue
    jobs=[(f["assets"][k]["href"],k) for f in days[d] for k in("green","nir","scl")]
    with ThreadPoolExecutor(9) as ex: got=list(ex.map(rd,jobs))
    m={k:np.zeros((H,W),"uint16") for k in("green","nir","scl")}
    for (h,k),a in zip(jobs,got): m[k]=np.where(m[k]>0,m[k],a)
    good=(m["green"]>0)&(m["nir"]>0)&~np.isin(m["scl"],(0,1,3,8,9,10)); wet=good&(m["green"]>m["nir"]); seen+=good; hits+=wet; np.savez_compressed(part,good=good,wet=wet); print(key,d,"clear share",round(float(good.mean()),2),"water share",round(float((good&(m['green']>m['nir'])).sum()/max(good.sum(),1)),3),round(time.time()-t0),"s",flush=True)
np.savez_compressed(D+"/water.npz",hits=hits,seen=seen,ox=L,oy=U,zone=zone,days=np.array(pick))
print(key,(H,W),"seen on fewer than 2 dates",round(float((seen<2).mean()),3),"water by dates",[int((hits>=k).sum()) for k in(1,2,3,4)])
