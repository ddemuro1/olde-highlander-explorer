"""Detect stair flights in a floor-plan image (used by build_traced_data.py). Treads are the thin dark lines left once the thick
walls are removed; a flight is a stack of at least five of them, evenly spaced 0.5-1.4 ft apart, each 2.4-6 ft long."""
import json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def detect(r):
    """Stair flights on one traced plan floor: stacks of >=5 evenly spaced thin parallel lines. Returns [{ori:'h'|'v', n, box:[x0,y0,x1,y1] px}]."""
    import os
    im=np.array(Image.open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),r['source']['file'])).convert('RGB')).astype(int)
    sc=r['scale_px_per_ft']
    dark=im.max(2)<110
    # remove thick walls: opening by ~0.45ft keeps walls, thin lines are the remainder
    k=max(3,int(sc*.3))|1
    thick=ndi.binary_opening(dark,structure=np.ones((k,k)))
    thin=dark&~ndi.binary_dilation(thick,iterations=2)
    res=[]
    for ori in (0,1):
        m=thin if ori==0 else thin.T            # ori 0: horizontal treads
        segs=[];minlen=int(2.4*sc);open_={}
        H,W=m.shape
        for y in range(H+1):
            cur={}
            if y<H:
                row=np.concatenate([[0],m[y].astype(np.int8),[0]]);d=np.diff(row)
                for x0,x1 in zip(np.nonzero(d==1)[0],np.nonzero(d==-1)[0]):
                    if minlen<=x1-x0<=6*sc: cur[(int(x0)//4,int(x1)//4)]=(int(x0),int(x1))
            for k in list(open_):
                if k not in cur:
                    ys,x0,x1=open_.pop(k)
                    if len(ys)<=.25*sc+1: segs.append((x0,x1,(ys[0]+ys[-1])/2))
            for k,(x0,x1) in cur.items():
                if k in open_: open_[k][0].append(y)
                else: open_[k]=([y],x0,x1)
        # group segments with similar x-extent into stacks
        segs.sort(key=lambda s:(round(s[0]/(.5*sc)),s[2]))
        used=[False]*len(segs)
        for i,a in enumerate(segs):
            if used[i]: continue
            grp=[a];used[i]=True
            for j,b in enumerate(segs):
                if used[j]: continue
                if abs(b[0]-a[0])<.6*sc and abs(b[1]-a[1])<.6*sc: grp.append(b);used[j]=True
            if len(grp)>=5:
                ys=sorted(g[2] for g in grp);d=np.diff(ys)
                if d.size and .5*sc<np.median(d)<1.4*sc and (np.abs(d-np.median(d))<.35*sc).mean()>.6:
                    x0=min(g[0] for g in grp);x1=max(g[1] for g in grp)
                    box=[x0,ys[0],x1,ys[-1]] if ori==0 else [ys[0],x0,ys[-1],x1]
                    res.append(dict(ori='h' if ori==0 else 'v',n=len(grp),box=[float(v) for v in box]))
    return res
