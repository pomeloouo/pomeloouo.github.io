// 每瓣內容整塊截圖：node panels.mjs <輸出資料夾> <寬> <高> <dark|light> <代號,代號>
import p from 'puppeteer-core';
const [,,out,W,H,th,ids]=process.argv;const b=await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
for(const id of ids.split(',')){const pg=await b.newPage();await pg.setViewport({width:+W,height:+H});await pg.emulateMediaFeatures([{name:'prefers-color-scheme',value:th},{name:'prefers-reduced-motion',value:'reduce'}]);
await pg.goto('http://localhost:8124/pomlo.html#'+id,{waitUntil:'load'});await pg.waitForFunction('window.__stage',{timeout:30000});await new Promise(r=>setTimeout(r,2500));
await pg.evaluate(id=>document.querySelectorAll('#'+id+' img').forEach(i=>i.loading='eager'),id);await new Promise(r=>setTimeout(r,700));
const el=await pg.$('#'+id);await el.screenshot({path:`${out}/pn-${th}-${W}-${id}.png`});await pg.close()}
await b.close();
