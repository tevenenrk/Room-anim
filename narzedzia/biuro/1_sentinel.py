# Sentinel-2 (17 V 2024) wycinki: C = 80 km wokół Prenzlau (dla planety), D = 26 x 26 km w metrach makiety (dla terenu)
import sys,numpy as np,rasterio
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_bounds
from rasterio.windows import from_bounds as wfb
from pyproj import Transformer
t=sys.argv[1]; lo0,la0,lo1,la1,W,H=13.25,52.95,14.55,53.68,4096,3840
u=f'/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/33/U/{t}/2024/5/S2A_33U{t}_20240517_0_L2A/TCI.tif'
E=dict(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_MULTIRANGE='YES',GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES')
with rasterio.Env(**E), rasterio.open(u) as s:
    tr=Transformer.from_crs(4326,s.crs,always_xy=True); print(t,s.bounds)
    def wyc(xs,ys,f,W,H,T,crs,n):
        b=s.bounds; l,r=max(min(xs)-300,b.left),min(max(xs)+300,b.right); d,g=max(min(ys)-300,b.bottom),min(max(ys)+300,b.top); out=np.zeros((3,H,W),np.float32)
        if l<r and d<g:
            w=wfb(l,d,r,g,s.transform); h_,w_=int(w.height/f),int(w.width/f); a=s.read(window=w,out_shape=(3,h_,w_),resampling=Resampling.average).astype(np.float32); a[:,(a==0).all(0)]=np.nan
            for i in range(3): reproject(a[i],out[i],src_transform=from_bounds(l,d,r,g,w_,h_),src_crs=s.crs,dst_transform=T,dst_crs=crs,resampling=Resampling.cubic,src_nodata=np.nan,dst_nodata=0)
        np.save(f'{n}_{t}.npy',np.clip(out,0,255).astype(np.uint8)); print(n,t,(out.sum(0)>0).mean())
    xs,ys=tr.transform([lo0,lo0,lo1,lo1],[la0,la1,la0,la1]); wyc(xs,ys,1.6,W,H,from_bounds(lo0,la0,lo1,la1,W,H),4326,'C')
    KX,KZ,LON0,LAT0=111320*np.cos(np.radians(53.3123))*1.00336,111267.0,13.8563,53.3123; q=13000; cx,cz=1000,-900; a0,a1,b0,b1=LON0+(cx-q)/KX,LON0+(cx+q)/KX,LAT0-(cz+q)/KZ,LAT0-(cz-q)/KZ; print(a0,a1,b0,b1)
    xs,ys=tr.transform([a0,a0,a1,a1],[b0,b1,b0,b1]); wyc(xs,ys,1,4096,4096,from_bounds(a0,b0,a1,b1,4096,4096),4326,'D')
