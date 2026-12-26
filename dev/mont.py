import cv2,numpy as np,sys,os
S=os.environ['S']+'/'
r=lambda n:cv2.imdecode(np.fromfile(S+n+'.png',np.uint8),1)
o,h,*n=sys.argv[1:]; h=int(h); I=[r(x) for x in n]
cv2.imencode('.png',np.hstack([cv2.resize(i,(int(i.shape[1]*h/i.shape[0]),h),interpolation=cv2.INTER_AREA) for i in I]))[1].tofile(S+o+'.png')
