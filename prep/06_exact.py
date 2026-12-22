"""How close is the browser solver to the true best plan? Exact answer from HiGHS, same data and rules."""
import json, math, sys, numpy as np, time
from scipy.optimize import milp, LinearConstraint, Bounds
from scipy.sparse import coo_matrix
place=sys.argv[1] if len(sys.argv)>1 else "sherpur"; d=json.load(open(f"public/data/{place}/area.json",encoding="utf-8")); names=sorted({u["name"] for u in d["unions"]}); cap,mx,det,W=25,500,1.25,3
cells,cs=d["cells"],d["centres"]; P=[]
for j,c in enumerate(cs):
    for i,h in enumerate(cells):
        w=math.hypot(h[0]-c["x"],h[1]-c["y"])*det
        if w<=mx:
            for near,n in((1,h[2]),(0,h[3])):
                if n>0: P.append((i*2+near,j,n,(W if near else 1)*(1-.5*w/mx)))
keys={k:r for r,k in enumerate(sorted({p[0] for p in P}))}; sup=np.zeros(len(keys))
for k,_,n,_ in P: sup[keys[k]]=n
nx,m=len(P),len(cs); out=[]
limit=max(3,math.ceil(30/len({d['unions'][c['u']]['name'] for c in cs}))) # same rule as areaLimit(20, areas) in src/solver.ts
for K,uc in((20,None),(20,limit)):
    R,C,V=[],[],[]; add=lambda r,c,v:(R.append(r),C.append(c),V.append(v))
    for q,(k,j,n,v) in enumerate(P): add(keys[k],q,1); add(len(keys)+j,q,1)
    for j in range(m): add(len(keys)+j,nx+j,-cap); add(len(keys)+m,nx+j,1)
    ub=list(sup)+[0]*m+[K]
    if uc:
        for j,c in enumerate(cs): add(len(keys)+m+1+names.index(d["unions"][c["u"]]["name"]),nx+j,1)
        ub+=[uc]*len(names)
    A=coo_matrix((V,(R,C)),shape=(len(ub),nx+m)).tocsr(); t=time.time()
    r=milp(-np.array([p[3] for p in P]+[0]*m),constraints=LinearConstraint(A,-np.inf,ub),bounds=Bounds(0,[p[2] for p in P]+[1]*m),integrality=[0]*nx+[1]*m,options={"time_limit":25})
    out.append({"k":K,"maxPerUnion":uc,"exactValue":round(-r.fun,1),"provenBest":r.status==0,"upperBound":round(-r.mip_dual_bound,1),"seconds":round(time.time()-t,1)}); print(out[-1],flush=True)
json.dump(out,open("results/exact"+("" if place=="sherpur" else "-"+place)+".json","w"),indent=1)
