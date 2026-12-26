// 從真實場景拍首頁入口圖與分享圖：node poster.mjs <輸出資料夾>
import p from 'puppeteer-core';
const b=await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
for(const[n,w,h,q,css]of[['home-dark',1160,600,'','.hero,.nav,.rim,.pick{display:none!important}'],['home-light',1160,600,'?theme=light','.hero,.nav,.rim,.pick{display:none!important}'],['home-m',420,520,'','.hero,.nav,.rim,.pick{display:none!important}'],['home-m-light',420,520,'?theme=light','.hero,.nav,.rim,.pick{display:none!important}'],['og',1200,630,'','.nav,.rim,.pick,.hero .act,.hero p:not(.sub){display:none!important}']]){
 const pg=await b.newPage();await pg.setViewport({width:w,height:h,deviceScaleFactor:n==='og'?1:2});await pg.goto('http://localhost:8124/pomlo.html'+q);await pg.waitForFunction('window.__stage');await pg.addStyleTag({content:css});await pg.evaluate(()=>__stage.debug.set({psi:1.25}));await new Promise(r=>setTimeout(r,900));await pg.screenshot({path:`${process.argv[2]}/${n}.png`});await pg.close()}
await b.close();
