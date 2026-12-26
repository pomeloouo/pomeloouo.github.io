"""標題字型只抓頁面用到的字：python font.py（字型 Chiron GoRound TC，SIL OFL）"""
import re,urllib.request,urllib.parse
b=open('body.html',encoding='utf-8').read()
t=''.join(re.findall(r'data-name="(.*?)"',b))+''.join(''.join(m) for m in re.findall(r'<h[123][^>]*>(.*?)</h|<p class="sub">(.*?)</p|<summary>(.*?)</s|loading="lazy"><b>(.*?)</b',b))
t=''.join(sorted(set(re.sub('<.*?>','',t)+'0123456789v.Pomlo我一手做出來的機械手臂控制平台')))
ua={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'}
g=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers=ua),timeout=30).read()
css=g('https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@700&text='+urllib.parse.quote(t)).decode()
u=re.findall(r'url\((.*?)\)',css); print(len(t),'字',len(u)); d=g(u[0]); open('../assets/pomlo/display.woff2','wb').write(d); print(len(d))
