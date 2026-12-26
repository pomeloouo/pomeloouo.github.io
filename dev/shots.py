"""把介紹頁截圖轉成網站用的 webp，只遮內部 IP。python shots.py <來源 img 資料夾> <檢查圖輸出夾>"""
import cv2,numpy as np,sys,os
D,OUT=sys.argv[1:3]; W='../img/pomlo/text'; os.makedirs(W,exist_ok=True)
rd=lambda n:cv2.imdecode(np.fromfile(f'{D}/{n}.jpg',np.uint8),1)
def wr(p,i,q=80): cv2.imencode('.webp',i,[cv2.IMWRITE_WEBP_QUALITY,q])[1].tofile(p)
NAMES=['01-home','02-teach','03-points','04-programs','07-devices','11-matrix','14-vjobs','17-photos','18-gpad','19-yam','20-io','21-vars','22-editor-stack','23-templates-test','24-vision-live','25-inspect-run','26-calib-shot','28-pallets-3d','29-yam-shot','30-pulso-week']
FIX={'07-devices':[(254,300,346,324)]}   # 內部 IP
def cover(i,x0,y0,x1,y1):
    r=i[y0:y1,x0:x1]; e=np.concatenate([r[0],r[-1]]); r[:]=np.median(e,axis=0)
def run():
    for n in NAMES:
        i=rd(n)
        for b in FIX.get(n,[]): cover(i,*b)
        if n=='07-devices': i=i[100:640,212:1172]   # 右半是空的
        if n=='26-calib-shot': i=i[:700]
        wr(f'{W}/{n[3:]}.webp',i); cv2.imencode('.png',i)[1].tofile(f'{OUT}/m-{n}.png')
    wr(f'{W}/photo-parts.webp',rd('photo-parts')[110:570,340:1030]); wr(f'{W}/photo-yam.webp',rd('photo-yam')[290:610,300:780])
if __name__=='__main__': run()
