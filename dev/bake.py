"""烘焙柚子貼圖：python bake.py  → ../assets/pomlo/*.webp
disc：切面（平面投影）  side：切開的側面  rind：果皮。data 圖：R=高低 G=果肉遮罩"""
import numpy as np, os
import cv2
N=8; out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','pomlo'); os.makedirs(out,exist_ok=True)
def h2(ix,iy,s):
    a=np.sin(ix*127.1+iy*311.7+s*74.7)*43758.5453; return (a-np.floor(a)).astype(np.float32)
def sm(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def noise(x,y,s):
    xi,yi=np.floor(x),np.floor(y); f,g=x-xi,y-yi; f=f*f*(3-2*f); g=g*g*(3-2*g)
    return (h2(xi,yi,s)*(1-f)+h2(xi+1,yi,s)*f)*(1-g)+(h2(xi,yi+1,s)*(1-f)+h2(xi+1,yi+1,s)*f)*g
def fbm(x,y,s,o=4):
    v=0;a=.5
    for i in range(o): v=v+a*noise(x*2**i,y*2**i,s+i*7); a*=.5
    return v
def voro(x,y,s,j=.85,wrap=None):
    xi,yi=np.floor(x),np.floor(y); f1=np.full(x.shape,9.,np.float32); f2=f1.copy(); idv=np.zeros_like(f1)
    for dx in(-1,0,1):
        for dy in(-1,0,1):
            cx,cy=xi+dx,yi+dy
            kx,ky=(cx%wrap,cy%wrap) if wrap else (cx,cy)
            d=np.hypot(cx+.5+(h2(kx,ky,s)-.5)*j-x,cy+.5+(h2(kx,ky,s+3)-.5)*j-y)
            n=d<f1; f2=np.where(n,f1,np.minimum(f2,d)); f1=np.where(n,d,f1); idv=np.where(n,h2(kx,ky,s+9),idv)
    return f1,f2,idv
def lerp(a,b,t): return a+(b-a)*t[...,None]
C=lambda h:np.array([int(h[i:i+2],16)/255 for i in(0,2,4)],np.float32)
def pulp(x,y,s,blush):
    """果粒：x 橫向、y 沿果瓣長向（外大內小的長水滴）"""
    wx=x+(fbm(x*.35,y*.2,s+50)-.5)*1.3; wy=y+(fbm(x*.4+9,y*.25,s+60)-.5)*.9
    f1,f2,i=voro(wx,wy,s); e=f2-f1
    body=sm(.02,.34,e); dome=np.sqrt(np.clip(1-(f1/.85)**2,0,1))
    fib=noise(wx*7,wy*.9,s+80)
    h=body*(.45+.55*dome)*(.82+.18*i)+.05*fib
    t=np.clip(.5*i+.35*dome+.25*fib-.05,0,1)
    c=lerp(C('f7d67c'),C('efa24e'),t*(.35+.65*blush)); c=lerp(c,C('ec7a62'),np.clip(blush*(.25+.75*i)-.12,0,1)*.8)
    c=lerp(C('fbe9bd')*1.0,c,.25+.75*body)
    return h,np.clip(c,0,1),i
def save(name,rgb,q,size=None):
    im=(np.clip(rgb,0,1)*255+.5).astype(np.uint8)[...,::-1]
    if size and size[0]!=im.shape[1]: im=cv2.resize(im,size,interpolation=cv2.INTER_AREA)
    cv2.imencode('.webp',im,[cv2.IMWRITE_WEBP_QUALITY,q])[1].tofile(os.path.join(out,name))
def disc(S=2048):
    v=(np.arange(S,dtype=np.float32)+.5)/S*2-1; X,Y=np.meshgrid(v,-v); X*=1.02;Y*=1.02
    r=np.hypot(X,Y); th=np.arctan2(Y,X); w=2*np.pi/N
    k=np.floor(th/w+.5); lt=th-k*w; k=k%N
    H=np.zeros_like(r);M=np.zeros_like(r);col=np.zeros(r.shape+(3,),np.float32)
    # 白瓤：海綿狀
    sp=fbm(X*26,Y*26,5,4); sp2=fbm(X*90,Y*90,8,2)
    pith=lerp(C('f3efdc'),C('fffdf2'),sm(.3,.7,sp)); pith=lerp(pith,C('e9ecc0'),sm(.90,.975,r)*.8)
    pith=lerp(pith,C('b9cf52'),sm(.955,.985,r)); pith=lerp(pith,C('8fae22'),sm(.98,.995,r))
    Hp=.42+.16*sp+.07*sp2
    for i in range(N):
        m=k==i
        a0=h2(i,1.,2)*.008+.007; ro=.862+(h2(i,2.,2)-.5)*.03; ri=.115+h2(i,3.,2)*.03
        R=r[m];T=lt[m]; wob=(fbm(R*9+i*5,T*3,i+1.,3)-.45)*.012
        de=R*np.sin(np.clip(w/2-np.abs(T),0,1))-a0*(1+.4*R)+wob
        do=ro-R+(fbm(T*9+i*3,R*0+1,31.,3)-.45)*.035-.05*(np.abs(T)/(w/2))**4; di=R-ri
        q=.035; d=-q*np.log(np.exp(-np.clip(de,-.3,1)/q)+np.exp(-np.clip(do,-.3,1)/q)+np.exp(-np.clip(di,-.3,1)/q))
        mk=sm(-.002,.007,d)
        blush=np.clip(.30+.55*sm(.75,.2,R)+.5*(fbm(R*3+i,T*4,i+20.,2)-.5)+(h2(i,7.,1)-.5)*.2,0,1)
        h,c,_=pulp(T*(R+.42)*31,R*9.5+i*13.7,i+1.,blush)
        # 靠膜的一圈較淡，像光從邊緣滲進來
        c=lerp(c,C('fdeec4'),sm(.03,.0,d)*.55); h=h*sm(0,.028,d)*.9+.1
        H[m]=Hp[m]*(1-mk)+h*mk; M[m]=mk; col[m]=pith[m]*(1-mk[:,None])+c*mk[:,None]
        col[m]=col[m]*(1-.10*(sm(-.012,0,d)*(1-mk)))[:,None]
    ck=sm(.105,.07,r)*(fbm(X*40,Y*40,3,3)); H=H*(1-.5*ck)
    for q,s in((86,2048),(82,1024)):
        save(f'disc-{s}.webp',col,q,(s,s)); save(f'disc-d-{s}.webp',np.stack([H,M,M*0],-1),88 if s>1500 else 85,(s,s))
def side(W=1280,Hh=560):
    u=(np.arange(W)+.5)/W; v=(np.arange(Hh)+.5)/Hh; U,V=np.meshgrid(u.astype(np.float32),v.astype(np.float32)); asp=Hh/W
    Y=V*asp; sp=fbm(U*26,Y*26,15,4)
    pith=lerp(C('fbf6e6'),C('fffdf2'),sm(.3,.7,sp)); pith=lerp(pith,C('dfe6a8'),sm(.93,.99,U)*.8)
    ro=.862-.10*(np.abs(V-.5)*2)**3+(fbm(V*5,U*0,4.,3)-.45)*.03; ri=.055
    d=np.minimum(ro-U,U-ri)
    mk=sm(-.002,.008,d)
    # 側面的果粒由外往內斜向排列
    x=(V-.5)*(30-9*U)+np.sin(U*3.4)*1.1; y=U*11
    blush=np.clip(.3+.5*sm(.75,.2,U)+.5*(fbm(U*4,V*3,33.,2)-.5),0,1)
    h,c,_=pulp(x,y,77.,blush*.8); c=c*.62+C('f8cf80')*.38; c=lerp(c,C('fdeec4'),sm(.04,0,d)*.55); h=h*sm(0,.03,d)
    # 殘留的薄膜
    f=.5*sm(.5,.85,fbm(U*5+3,V*3,41.,4)); c=lerp(c,C('fbeccb'),f*.5); h=h*(1-.5*f)+.3*f
    H=(.45+.05*sp)*(1-mk)+h*mk; col=pith*(1-mk[...,None])+c*mk[...,None]
    save('side.webp',col,86); save('side-d.webp',np.stack([H,mk,mk*0],-1),86)
def rind(S=512):
    v=(np.arange(S,dtype=np.float32)+.5)/S; X,Y=np.meshgrid(v,v)
    f1,f2,i=voro(X*26,Y*26,3,.8,26); g1,_,j=voro(X*11,Y*11,5,.8,11)
    pit=sm(.36,.06,f1)*(.5+.5*i); big=.5+.5*np.cos(g1*2.4)
    H=.75-.55*pit+.12*big
    c=lerp(C('a8c02c'),C('c9d444'),big*.7*(.4+.6*fbm(np.cos(X*6.2832)*2+5,np.cos(Y*6.2832)*2+np.sin(X*6.2832),6.,3))); c=lerp(c,C('7f9a1c'),pit*.6)
    save('rind.webp',c,84); save('rind-d.webp',np.stack([H,H*0,H*0],-1),86)
if __name__=='__main__':
    import sys
    for f in sys.argv[1:] or ['disc','side','rind']: globals()[f]()
