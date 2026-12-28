# złożenie i barwa: jak earth_wybrzeze (te same przekształcenia), odcień z mapy Pomorza
import os; ASSETS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','assets','')
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, binary_dilation
k=sys.argv[1]; R=ASSETS+'ziemia/earth/'
if k=='C': lo0,la0,lo1,la1=13.25,52.95,14.55,53.68; T=['VV','VU','UV','UU']; px=20*4
else: lo0,lo1,la0,la1=13.676476059443923,14.066094597315422,53.20355257264058,53.43722473060296; T=['VV','VU']; px=6.35*4
o=None
for t in T:
    a=np.load(f'{k}_{t}.npy').transpose(1,2,0)
    if o is None: o=a.copy()
    else: m=o.sum(2)<6; o[m]=a[m]
H,W=o.shape[:2]; print('brak',(o.sum(2)<6).mean())
p=Image.open(R+'earth_pomorze.webp').convert('RGBA'); pw,ph=p.size; ax=pw/6.0; ay=ph/3.2
q=Image.merge('RGB',p.split()[:3]).crop((int((lo0-12.6)*ax),int((55.8-la1)*ay),int((lo1-12.6)*ax),int((55.8-la0)*ay))); sw,sh=W//4,H//4; q=np.asarray(q.resize((sw,sh),Image.BICUBIC)).astype(np.float32)
s=np.asarray(Image.fromarray(o).resize((sw,sh),Image.BOX)).astype(np.float32)
up=lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize((W,H),Image.BILINEAR))
f=o.astype(np.float32); lum=f@np.array([.3,.59,.11],np.float32); wU=np.clip((44-lum)/10,0,1)*np.clip((f[...,2]-f[...,0]+6)/8,0,1); wU=G(wU,1)
land=255*np.power(f/255,.80)*np.array([1.05,.97,.95],np.float32)*(1 if k=="C" else 1); g=land@np.array([.3,.59,.11],np.float32); land=g[...,None]+(land-g[...,None])*.72
lm=np.asarray(Image.fromarray(land.clip(0,255).astype(np.uint8)).resize((sw,sh),Image.BOX)).astype(np.float32); sg=2500/px
for c in range(3):
    r=np.clip(G(q[...,c],sg)/np.maximum(G(lm[...,c],sg),8),.75,1.7); land[...,c]*=up(1+.55*(r-1))
wat=f+np.array([18,27,37],np.float32); out=land*(1-wU[...,None])+wat*wU[...,None]
im=Image.fromarray(out.clip(0,255).astype(np.uint8)); n={'C':'earth_uckermark','D':'okolica_dal'}[k]; im.save(n+'.webp',quality=82,method=4); im.resize((1000,1000*H//W)).save(n+'.jpg'); print(out.mean((0,1)))
