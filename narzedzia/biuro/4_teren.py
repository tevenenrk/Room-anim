import os; ASSETS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','assets','')
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
A=ASSETS+''
d=np.load('dem.npy'); d=G(d,1.2)[::2,::2]-3.79; np.clip(d*10,-32000,32000).round().astype('<i2').tofile(A+'rakieta/biuro/teren.bin'); print(d.shape,d.min(),d.max())
# barwa Sentinela dopasowana do zdjęcia okolicy (nakładka 4 x 4 km)
o=np.asarray(Image.open('okolica_dal.webp').convert('RGB')).astype(np.float32); n=4096; m=n/26000
x0,z0=(800-2000-1000+13000)*m,(-380-2000+900+13000)*m; b=[int(round(v)) for v in (x0,z0,x0+4000*m,z0+4000*m)]
s=np.asarray(Image.fromarray(o[b[1]:b[3],b[0]:b[2]].astype(np.uint8)).resize((630,630))).astype(np.float32); f=np.asarray(Image.open(A+'makieta/okolica.webp').convert('RGB').resize((630,630),Image.LANCZOS)).astype(np.float32)
brz=np.ones((630,630),bool); brz[90:-90,90:-90]=False      # tylko brzeg: tam nastąpi przejście
print(s[brz].mean(0),s[brz].std(0),f[brz].mean(0),f[brz].std(0))
g=np.array([.88,.885,1.0]); o=(o*g).clip(0,255)
Image.fromarray(o.astype(np.uint8)).save(A+'rakieta/biuro/teren.webp',quality=80,method=5)
c=Image.new('RGB',(1260,630)); c.paste(Image.fromarray((s*g).clip(0,255).astype(np.uint8)),(0,0)); c.paste(Image.fromarray(f.astype(np.uint8)),(630,0)); c.save('dop.jpg')
