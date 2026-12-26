import cv2,numpy as np,sys
S=sys.argv[1]+'/'
for a,b,e,q in [('home-dark','home-dark','webp',82),('home-light','home-light','webp',82),('home-m','home-m','webp',80),('home-m-light','home-m-light','webp',80),('og','og','jpg',88)]:
    i=cv2.imdecode(np.fromfile(S+a+'.png',np.uint8),1); f=cv2.IMWRITE_WEBP_QUALITY if e=='webp' else cv2.IMWRITE_JPEG_QUALITY
    d=cv2.imencode('.'+e,i,[f,q])[1]; d.tofile(f'../img/pomlo/{b}.{e}'); print(b,i.shape,len(d)//1024,'KB')
