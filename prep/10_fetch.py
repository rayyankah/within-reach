"""Cut one place out of Overture Maps (buildings, water, areas). Run: python prep/10_fetch.py <place> <buildings|water|areas>"""
import duckdb,json,sys,time
sys.path.insert(0,"prep"); from places import PLACES
key,what=sys.argv[1:3]; p=PLACES[key]; x0,y0,x1,y1=p["box"]; t=time.time(); rel="2026-12-16.0"
c=duckdb.connect(); c.execute("install httpfs;load httpfs;set s3_region='us-west-2';set memory_limit='700MB';set threads=8;set preserve_insertion_order=false")
hit=f"bbox.xmin<{x1} and bbox.xmax>{x0} and bbox.ymin<{y1} and bbox.ymax>{y0}"
def src(th,ty): # the index says which files cover this box, so the rest are never opened
    f=[r[0]["aws"]["href"] for r in c.execute(f"select assets from read_parquet('https://stac.overturemaps.org/{rel}/collections.parquet') where collection='{ty}' and {hit}").fetchall()]
    print(ty,"files",len(f),flush=True); return f"read_parquet({f})"
if what=="buildings":
    r=c.execute(f"select (bbox.xmin+bbox.xmax)/2,(bbox.ymin+bbox.ymax)/2,(bbox.xmax-bbox.xmin)*(bbox.ymax-bbox.ymin)*1.2309e10,sources[1].dataset from {src('buildings','building')} where {hit}").fetchall()
    from collections import Counter; print(Counter(q[3] for q in r)); out=[[round(a,6),round(b,6),round(m)] for a,b,m,_ in r]
elif what=="water": out=[{"id":a,"subtype":s,"class":k,"wkb":bytes(g).hex()} for a,s,k,g in c.execute(f"select id,subtype,class,geometry::blob from {src('base','water')} where {hit}").fetchall()]
else: out=[{"subtype":a,"class":b,"name":n,"wkb":bytes(g).hex()} for a,b,n,g in c.execute(f"select subtype,class,names.primary,geometry::blob from {src('divisions','division_area')} where {hit} and country='{p['iso']}'").fetchall()]
json.dump(out,open(f"data/raw/{key}/{what}.json","w")); print(key,what,len(out),round(time.time()-t),"s",flush=True)
