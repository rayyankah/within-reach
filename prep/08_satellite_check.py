"""How many hand-drawn ponds does the satellite layer see? And draw the water layer as one small image."""
import json,math,numpy as np
from PIL import Image
z=np.load("data/raw/water.npz"); H=z["hits"]>=2; ox,oy=float(z["ox"]),float(z["oy"]); h,w=H.shape
def utm(lon,lat):
    a=6378137.0;f=1/298.257223563;k=.9996;e2=f*(2-f);ep=e2/(1-e2);p=math.radians(lat);l=math.radians(lon-87)
    N=a/math.sqrt(1-e2*math.sin(p)**2);T=math.tan(p)**2;C=ep*math.cos(p)**2;A=l*math.cos(p)
    M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*math.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*math.sin(4*p)-(35*e2**3/3072)*math.sin(6*p))
    return 500000+k*N*(A+(1-T+C)*A**3/6),k*(M+N*math.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24))
up=json.load(open("data/raw/unions.json"))
def inside(x,y,r):
    c=False;j=len(r)-1
    for i in range(len(r)):
        a,b=r[i],r[j]
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]: c=not c
        j=i
    return c
rows=[]
for o in json.load(open("data/raw/osm_water.json")):
    for r in o["rings"]:
        cx=sum(p[0] for p in r)/len(r); cy=sum(p[1] for p in r)/len(r)
        if not any(inside(cx,cy,u["ring"]) for u in up): continue
        P=[utm(*p) for p in r]; A=abs(sum(P[i][0]*P[(i+1)%len(P)][1]-P[(i+1)%len(P)][0]*P[i][1] for i in range(len(P))))/2
        x0,x1=min(p[0] for p in P),max(p[0] for p in P); y0,y1=min(p[1] for p in P),max(p[1] for p in P)
        c0,c1,r0,r1=int((x0-ox)//10),int((x1-ox)//10),int((oy-y1)//10),int((oy-y0)//10); hit=tot=0
        for i in range(max(r0,0),min(r1+1,h)):
            for j in range(max(c0,0),min(c1+1,w)):
                if inside(ox+j*10+5,oy-i*10-5,P): tot+=1; hit+=bool(H[i,j])
        if not tot: i,j=int((oy-sum(p[1] for p in P)/len(P))//10),int((sum(p[0] for p in P)/len(P)-ox)//10); tot=1; hit=int(bool(0<=i<h and 0<=j<w and H[i,j]))
        rows.append((A,hit,tot,o["class"],o["subtype"]))
ponds=[r for r in rows if r[4] not in("river","stream","canal")]; out=[]
for a,b,n in((0,500,"under 500 m2"),(500,1000,"500 to 1,000 m2"),(1000,5000,"1,000 to 5,000 m2"),(5000,1e12,"over 5,000 m2")):
    s=[r for r in ponds if a<=r[0]<b]; out.append({"size":n,"drawn":len(s),"seen":sum(r[1]>0 for r in s)}); print(out[-1])
print("all",len(ponds),"seen",sum(r[1]>0 for r in ponds)); json.dump(out,open("results/satellite-check.json","w"),indent=1)
def utm_inv(E,N):
    lo,la=87+(E-500000)/(111320*math.cos(math.radians(N/110574))),N/110574
    for _ in range(30): e,n=utm(lo,la); lo+=(E-e)/(111320*math.cos(math.radians(la))); la+=(N-n)/110700
    return [round(lo,6),round(la,6)]
from PIL import ImageDraw
mask=Image.new("1",(w,h))
for u in up: ImageDraw.Draw(mask).polygon([((e-ox)/10,(oy-n)/10) for e,n in (utm(*p) for p in u["ring"])],fill=1)
H=H&np.array(mask) # draw only inside the upazila; the planning data also uses water just outside it
im=np.zeros((h,w,4),"uint8"); im[H]=(29,114,128,235); Image.fromarray(im).quantize(4).save("public/data/sherpur/water.png",optimize=True)
json.dump([utm_inv(ox,oy),utm_inv(ox+w*10,oy),utm_inv(ox+w*10,oy-h*10),utm_inv(ox,oy-h*10)],open("public/data/sherpur/water-corners.json","w"))
big=sorted((r for r in rows if r[0]>=5000),reverse=True)
print("large shapes: area m2, share the satellite saw as water, class"); [print(round(r[0]),f"{r[1]/r[2]:.0%}",r[3]) for r in big]
