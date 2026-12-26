"""組出 pomlo.html：head 沿用現有檔案，樣式用 page.css，內文用 body.html。"""
import re,sys
P='../pomlo.html'; s=open(P,encoding='utf-8').read(); css=open('page.css',encoding='utf-8').read(); body=open('body.html',encoding='utf-8').read()
import subprocess
old=subprocess.run(['git','show','main:pomlo.html'],capture_output=True).stdout.decode('utf-8')
v=re.findall(r'<div class="ver"><b>(.*?)</b><time datetime="(.*?)">(.*?)</time><p>(.*?)</p>',old); assert len(v)==12
body=body.replace('%VERS%','\n'.join(f'      <li><div><b>{a}</b><time datetime="{b}">{c}</time></div><p>{d}</p></li>' for a,b,c,d in v[::-1]))
head=old[:old.index('<style>')]
head=head.replace('content="#09090b"','content="#0c0f0b" data-dark="#0c0f0b" data-light="#d3dac5"').replace('theme.js?v=2','theme.js?v=3').replace('https://pomeloouo.github.io/og-cover.png','https://pomeloouo.github.io/img/pomlo/og.jpg')
# Pomlo 不提供給 AI 引用：拿掉結構化資料，並禁止摘要
head=re.sub(r'<script type="application/ld\+json">.*?</script>\n','',head,flags=re.S)
head,n=re.subn(r'<meta name="robots" content="[^"]*">','<meta name="robots" content="index, follow, nosnippet, noarchive">',head); assert n==1
D='不用寫程式，也能指揮機械手臂。搬貨、疊棧板、輸送帶夾取，都在一個網頁裡完成。'
head=re.sub(r'<title>.*?</title>','<title>Pomlo｜不用寫程式，也能指揮機械手臂</title>',head)
head=re.sub(r'(<meta name="description" content=")[^"]*',lambda m:m[1]+D,head)
head=re.sub(r'(<meta property="og:title" content=")[^"]*',lambda m:m[1]+'Pomlo｜不用寫程式，也能指揮機械手臂',head)
head=re.sub(r'(<meta property="og:description" content=")[^"]*',lambda m:m[1]+D,head)
boot='''<script>
/* 能跑 WebGL2 才進 3D 舞台；搜尋引擎、舊裝置與省流量模式看到的是一般可閱讀的頁面 */
/* 重新整理＝全新的柚子：清掉網址後面的 #，不直接打開上次那一瓣 */
(function(){try{var n=performance.getEntriesByType('navigation')[0];if(n&&n.type==='reload'&&location.hash){history.replaceState(null,'',location.pathname+location.search);if('scrollRestoration' in history)history.scrollRestoration='manual'}}catch(e){}})();
(function(){try{var c=document.createElement('canvas').getContext('webgl2',{failIfMajorPerformanceCaveat:true});if(!c)return;var l=c.getExtension('WEBGL_lose_context');l&&l.loseContext();var r=document.documentElement;r.classList.add('can3d');if(!(navigator.connection&&navigator.connection.saveData)){r.classList.add('stage');var m=document.createElement('link');m.rel='modulepreload';m.href='assets/pomlo-stage.js?v=1';document.head.appendChild(m)}}catch(e){}})();
</script>
<link rel="preload" href="assets/pomlo/display.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/theme.css?v=1">
<style>
@font-face{font-family:"Pomlo Display";src:url(assets/pomlo/display.woff2) format("woff2");font-weight:700;font-display:swap}
'''
out=head+boot+css+'</style>\n<script src="assets/analytics.js" defer></script>\n</head>\n'+body
open(P,'w',encoding='utf-8',newline='\n').write(out); print(len(out))
