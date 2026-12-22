from PIL import Image; import numpy as np, math
Image.MAX_IMAGE_PIXELS=None
im=Image.open('/tmp/ne/NE1_HR_LC_SR_W.tif')
W,N,E,S=-75,6,-32,-35
c=im.crop((int((W+180)*60),int((90-N)*60),int((E+180)*60),int((90-S)*60)))
a=np.asarray(c.convert('RGB'))
merc=lambda lat:math.log(math.tan(math.pi/4+math.radians(lat)/2))
ow=a.shape[1]; s=ow/math.radians(E-W); oh=int(round((merc(N)-merc(S))*s))
rows=[]
for j in range(oh):
    ym=merc(N)-(j+.5)/s; lat=math.degrees(2*math.atan(math.exp(ym))-math.pi/2)
    rows.append(min(a.shape[0]-1,int((N-lat)*60)))
out=Image.fromarray(a[rows])
out.save('/home/user/maptap/brasil.jpg',quality=82,optimize=True,progressive=True)
print(out.size)
