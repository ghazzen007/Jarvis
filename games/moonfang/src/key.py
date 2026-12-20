import numpy as np
from PIL import Image
def key_magenta(img):
    a=np.array(img.convert('RGB')).astype(np.int32)
    R,G,B=a[...,0],a[...,1],a[...,2]
    m=np.minimum(R,B)-G
    alpha=np.clip(1-(m-70)/90.0,0,1)
    # despill fringe: pull R,B toward G-based color
    fr=(alpha<1)&(alpha>0)
    out=np.dstack([R,G,B,(alpha*255).astype(np.int32)]).astype(np.uint8)
    o=out.astype(np.int32)
    lim=np.maximum(G+ (m.clip(0)*0.3).astype(np.int32),0)
    o[...,0]=np.where(fr,np.minimum(R,np.maximum(lim,G+40)),R)
    o[...,2]=np.where(fr,np.minimum(B,np.maximum(lim,G+40)),B)
    return Image.fromarray(o.clip(0,255).astype(np.uint8),'RGBA')
def key_color(img,col,tol=40):
    a=np.array(img.convert('RGB')).astype(np.int32)
    d=np.abs(a-np.array(col)).sum(-1)
    alpha=np.where(d<=tol,0,255).astype(np.uint8)
    return Image.fromarray(np.dstack([a.astype(np.uint8),alpha]),'RGBA')
def harden(img,th=110):
    a=np.array(img); a[...,3]=np.where(a[...,3]>=th,255,0); return Image.fromarray(a,'RGBA')
