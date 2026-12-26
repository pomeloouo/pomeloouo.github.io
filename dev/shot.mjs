// node shot.mjs 名稱 寬 高 '頁面網址尾' '{"t":..,"cur":..,"psi":..}' [等待ms] [theme]
import p from 'puppeteer-core';
const jobs=JSON.parse(process.argv[2]),out=process.argv[3];
const b=await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
await Promise.all(jobs.map(async j=>{const pg=await b.newPage();const log=[];pg.on('console',m=>['error','warn'].includes(m.type())&&log.push(m.text().slice(0,900)));pg.on('pageerror',e=>log.push('ERR '+e.message));
 await pg.setViewport({width:j.w,height:j.h,deviceScaleFactor:j.d||1,isMobile:!!j.m,hasTouch:!!j.m});
 if(j.rm)await pg.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 if(j.seen)await pg.evaluateOnNewDocument(v=>sessionStorage.setItem('pomlo-seen',v),j.seen);
 await pg.goto('http://localhost:8124/pomlo.html'+(j.u||''),{waitUntil:'load'});
 await pg.waitForFunction('window.__stage||!document.documentElement.classList.contains("stage")',{timeout:45000}).catch(e=>log.push('timeout'));
 await pg.bringToFront().catch(()=>{});
 if(j.t!=null){await pg.evaluate(async j=>{const s=window.__stage;s.debug.set({cur:j.cur});await new Promise(r=>setTimeout(r,1500));s.debug.freeze(j.t);},j)}
 if(j.set)await pg.evaluate(s=>window.__stage.debug.set(s),j.set); if(j.js)await pg.evaluate(j.js);
 await new Promise(r=>setTimeout(r,j.wait||2500));
 await pg.screenshot({path:`${out}/${j.n}.png`}); console.log(j.n,JSON.stringify(await pg.evaluate(()=>window.__stage&&window.__stage.debug.info())),log.join('\n'));
}));await b.close();
