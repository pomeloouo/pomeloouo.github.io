# 3D 版各段落配圖：python crops.py <截圖資料夾> <展示圖資料夾>
import cv2,numpy as np,sys,os
C,D=sys.argv[1:3];O='../img/pomlo/'
J=dict(one=('run6',1.6,(0,0,900,562)),corner=('corner',1.6,(340,385,836,522)),blocks=('editor',1.6,(370,240,530,331)),stuck=('stuck',1.6,(848,158,352,220)),
log=('run9',1.6,(885,158,315,197)),export=('export',1.6,(85,445,360,225)),label=('flat2',1.6,(305,562,920,575)),tray=(D+'/11-matrix.jpg',1,(555,290,680,425)),find=('../img/pomlo/vision.webp',1,(395,230,760,475)),
week=(D+'/30-pulso-week.jpg',1,(640,225,940,587)),items=('items',1.6,(95,270,360,225)),mode=('mode',1.6,(640,20,560,350)),zones=('zones',1.6,(535,98,650,406)),cut=('cut',1.6,(545,195,655,480)))
T=[]
for k,(f,s,b) in J.items():
    i=cv2.imdecode(np.fromfile(f if '/' in f else f'{C}/cap-{f}.png',np.uint8),1);x,y,w,h=[round(v*s) for v in b];i=i[y:y+h,x:x+w]
    W=960;i=cv2.resize(i,(W,round(W*h/w) if k=='cut' else 600),interpolation=cv2.INTER_AREA if w>W else cv2.INTER_LANCZOS4)
    cv2.imencode('.webp',i,[cv2.IMWRITE_WEBP_QUALITY,82])[1].tofile(O+f'u-{k}.webp');print(k,w,os.path.getsize(O+f'u-{k}.webp')//1024,'KB')
    j=cv2.resize(i,(480,300));cv2.putText(j,k,(8,290),0,.6,(0,255,255),2);T.append(j)
while len(T)%4:T.append(T[0]*0)
cv2.imencode('.jpg',np.vstack([np.hstack(T[i:i+4]) for i in range(0,len(T),4)]))[1].tofile(C+'/../crops.jpg')
