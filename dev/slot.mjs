// 穿模檢查：果瓣還沒高過鄰居之前，角度與水平位置必須和自己的缺口一致。node slot.mjs
import p from 'puppeteer-core';
const b=await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const pg=await b.newPage();await pg.setViewport({width:1280,height:720});await pg.goto('http://localhost:8124/pomlo.html');await pg.waitForFunction('window.__stage');await new Promise(r=>setTimeout(r,2300));
const run=(a,next)=>pg.evaluate(async(a,next)=>{const L=document.querySelectorAll('.rim a'),o={偏角:0,偏移:0,跳動:0};let l=null;const t0=performance.now();let fired=0;L[a].click();
 while(performance.now()-t0<8200){await new Promise(requestAnimationFrame);const e=performance.now()-t0;if(!fired&&e>(next>=0?4300:4300)){fired=1;next>=0?document.querySelector('#next').click():document.querySelector('#back').click()}
  const q=__stage.debug.slot();if(!q)continue;if(q.t<1.9&&q.y<.74){o.偏角=Math.max(o.偏角,Math.abs(q.da)*57.3);o.偏移=Math.max(o.偏移,q.dr)}
  if(l&&l.k===q.k&&q.t<1.5&&l.t<1.5)o.跳動=Math.max(o.跳動,Math.hypot(q.x-l.x,q.h-l.h,q.z-l.z));l=q}return o},a,next);
let bad=0;for(const[a,n]of[[+(process.argv[2]||1),-1],[+(process.argv[3]||5),1]]){const r=await run(a,n);const ok=r.偏角<.6&&r.偏移<.03&&r.跳動<.25;bad+=!ok;console.log(ok?'過':'沒過',a,n>0?'接著換下一瓣':'再放回去',`偏角 ${r.偏角.toFixed(2)}° 水平偏移 ${r.偏移.toFixed(3)} 單幀最大位移 ${r.跳動.toFixed(3)}`);await pg.keyboard.press('Escape');await new Promise(r=>setTimeout(r,3000))}
await b.close();process.exit(bad?1:0);
