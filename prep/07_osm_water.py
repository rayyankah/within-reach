"""Water shapes people drew in OpenStreetMap (via Overture Maps). Used only to check the satellite layer."""
import duckdb,json,struct,sys,time
rel=sys.argv[1] if len(sys.argv)>1 else "2026-12-16.0"; t=time.time()
c=duckdb.connect(); c.execute("install httpfs;load httpfs;set s3_region='us-west-2'")
r=c.execute(f"select id,subtype,class,geometry::blob from read_parquet('s3://overturemaps-us-west-2/release/{rel}/theme=base/type=water/*') where bbox.xmin<90.137 and bbox.xmax>89.88 and bbox.ymin<25.09 and bbox.ymax>24.906").fetchall()
def poly(b):
    e="<" if b[0]==1 else ">"; k=struct.unpack(e+"I",b[1:5])[0]&0xff; o=5
    def rings(o):
        n=struct.unpack_from(e+"I",b,o)[0]; o+=4; R=[]
        for _ in range(n):
            m=struct.unpack_from(e+"I",b,o)[0]; o+=4; v=struct.unpack_from(e+f"{2*m}d",b,o); o+=16*m; R.append(list(zip(v[::2],v[1::2])))
        return R,o
    if k==3: return [rings(o)[0][0]]
    if k==6:
        n=struct.unpack_from(e+"I",b,o)[0]; o+=4; out=[]
        for _ in range(n): R,o=rings(o+5); out.append(R[0])
        return out
    return []
out=[{"id":a,"subtype":s,"class":k,"rings":poly(bytes(g))} for a,s,k,g in r]; out=[x for x in out if x["rings"]]
json.dump(out,open("data/raw/osm_water.json","w"))
from collections import Counter; print(len(r),"features,",len(out),"areas",Counter((x["subtype"],x["class"]) for x in out).most_common(8),round(time.time()-t),"s")
