import numpy as np,rasterio
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_bounds
KX,KZ,LON0,LAT0=111320*np.cos(np.radians(53.3123))*1.00336,111267.0,13.8563,53.3123; q=13000; cx,cz=1000,-900; n=521
d=q/(n-1); a0,a1,b0,b1=LON0+(cx-q-d)/KX,LON0+(cx+q+d)/KX,LAT0-(cz+q+d)/KZ,LAT0-(cz-q-d)/KZ; o=np.zeros((n,n),np.float32)-999
with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'):
    for la in (53,):
        for lo in (13,14):
            u=f'/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N{la}_00_E{lo:03d}_00_DEM/Copernicus_DSM_COG_10_N{la}_00_E{lo:03d}_00_DEM.tif'
            with rasterio.open(u) as s:
                t=np.zeros_like(o)-999; reproject(rasterio.band(s,1),t,dst_transform=from_bounds(a0,b0,a1,b1,n,n),dst_crs=4326,resampling=Resampling.average,dst_nodata=-999); o=np.where(t>-900,t,o); print(lo,(t>-900).mean())
np.save('dem.npy',o); print(o.min(),o.max(),o[::65,::65].round())
