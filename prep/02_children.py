"""Cut the Bajitkhila window out of WorldPop 2025 (t_01 = ages 1-4, both sexes)."""
import json, numpy as np, rasterio
f=json.load(open("data/raw/upazila.geojson")); g=f["geometry"]
p=[q for poly in (g["coordinates"] if g["type"]=="MultiPolygon" else [g["coordinates"]]) for q in poly[0]]
W=(min(q[0] for q in p)-.01,min(q[1] for q in p)-.01,max(q[0] for q in p)+.01,max(q[1] for q in p)+.01)
with rasterio.open("data/raw/t01.tif") as s:
    t=s.transform; c0=int((W[0]-t.c)/t.a); c1=int((W[2]-t.c)/t.a); r0=int((W[3]-t.f)/t.e); r1=int((W[1]-t.f)/t.e)
    a=s.read(1,window=((r0,r1),(c0,c1))).astype("float32"); a=np.where((a==s.nodata)|(a<0),0,a)
np.savez("data/raw/children.npz",a=a,west=t.c+c0*t.a,north=t.f+r0*t.e,dx=t.a,dy=t.e)
print(a.shape,"children 1-4 in window",round(float(a.sum())),"max per cell",float(a.max()))
