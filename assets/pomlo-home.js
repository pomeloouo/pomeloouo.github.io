/* 首頁提到 Pomlo 的段落。AI 爬蟲被 robots.txt 擋在 /assets/pomlo 外面，讀不到；一般訪客照常看到。改首頁的 Pomlo 文字改這裡。 */
(function () {
  var H = [
`<a href="#pomlo">Pomlo</a>`,
`<a class="btn primary" href="#pomlo">看 Pomlo</a>`,
`<div class="stat"><b>15</b><span>個 Pomlo 正式版本</span></div>`,
`之後我<strong>獨立開發 Pomlo</strong>，一套用瀏覽器就能操作機械手臂、相機與夾爪的控制平台，已在實機上完成堆棧與取放測試。`,
`<section class="sec" id="pomlo" data-nosnippet>
  <div class="wrap">
    <div class="pomlo-table rv">
      <picture class="on-dark"><source media="(max-width:760px)" srcset="img/pomlo/home-m.webp?v=2" width="840" height="1040"><img src="img/pomlo/home-dark.webp?v=2" alt="柚子切面放在蛋糕架上，藍色的 YASKAWA 機械手臂正要夾起其中一瓣" width="2320" height="1200" loading="lazy" decoding="async"></picture>
      <picture class="on-light"><source media="(max-width:760px)" srcset="img/pomlo/home-m-light.webp?v=2" width="840" height="1040"><img src="img/pomlo/home-light.webp?v=2" alt="" width="2320" height="1200" loading="lazy" decoding="async"></picture>
      <div class="txt">
        <h2>Pomlo</h2>
        <p class="tagline">我一手做出來的<br>機械手臂控制平台</p>
        <p>不用寫程式，也能指揮機械手臂。介紹切成八瓣，想看哪一瓣，手臂就夾給你。</p>
        <div class="go"><a class="btn primary" href="pomlo.html">切開來看</a><a class="btn" href="pomlo-text.html" title="這裡比較詳細">技術面</a></div>
      </div>
    </div>
    <nav class="pomlo-cuts rv" aria-label="Pomlo 介紹主題"><a href="pomlo.html#why">為什麼需要</a><a href="pomlo.html#program">不用寫程式</a><a href="pomlo.html#stack">貨自動疊好</a><a href="pomlo.html#conveyor">輸送帶夾取</a><a href="pomlo.html#teach">手把手教</a><a href="pomlo.html#pulso">產量看得見</a><a href="pomlo.html#stable">出事不慌</a><a href="pomlo.html#brands">各廠牌都能接</a></nav>
    <p class="pomlo-role rv"><b>我的角色：</b>獨立開發者。需求定義、系統架構、C# 設備驅動、Node.js 伺服器、Vue 介面、實機測試與除錯、版本發佈與攜帶版打包，全部一手完成，並在實機上跑通堆棧、取放與視覺夾取。</p>
  </div>
</section>`,
`<div class="when now rv">現在</div>`,
`<div class="what rv">
        <h3>自動化軟體開發者（Pomlo 作者）</h3>
        <div class="co">個人專案｜機械手臂網頁控制平台</div>
        <ul>
          <li><b>獨立開發 Pomlo：</b>以 C# Gateway、Node.js 與 Vue 打造網頁化機械手臂控制平台，整合協作手臂、工業相機、夾爪與吸盤。</li>
          <li><b>堆棧與取放：</b>完成棧板四角定位、自動排箱、標籤朝外、第 6 軸轉向判斷、陣列取放與輸送帶追蹤夾取，並在實機上逐項驗證。</li>
          <li><b>現場可靠性：</b>追查拔網路線、暫停中斷線導致系統卡死的根本原因，加入心跳斷線偵測、讀取逾時保護與 Gateway 自動管理，單一設備出狀況不再拖垮整個系統。</li>
          <li><b>生產管理：</b>內建 Pulso 生產戰情，自動記錄稼動率、完成率與產量並匯出報表；操作員與工程師分開權限，避免現場誤改參數。</li>
          <li><b>交付與維護：</b>建立版本管理（v1.0 到 v1.3.9，共 15 版）、修改紀錄與一鍵啟動攜帶版，另一台電腦解壓即可使用。</li>
        </ul>
        <div class="links"><a class="btn sm" href="pomlo.html">Pomlo 完整介紹</a></div>
      </div>`,
`<a class="case rv" href="pomlo.html#imu">
        <div class="thumb"><img src="img/work/pith.webp?v=2" alt="PITH 手機遙控 App：手機帶動協作手臂，以及遙控電腦與九軸示教畫面" width="1200" height="675" loading="lazy" decoding="async"></div>
        <span class="ind">Android App、Python</span>
        <h3>PITH 手機遙控 App</h3>
        <p>一支手機遙控電腦，也能帶著機械手臂走。</p>
        <ul class="abil"><li>手機 App 開發</li><li>手機與電腦、設備即時連線</li><li>用手機感測器控制機械手臂</li></ul>
        <div class="foot"><span>看九軸示教影片</span><i>→</i></div>
      </a>`,
`<p>談過那麼多案子之後，我想證明自己不只會說，也能做。於是我獨立開發了 Pomlo：從設備驅動、伺服器到操作介面，一行一行寫出一套讓現場人員用瀏覽器就能操作機械手臂的平台，並在實機上把堆棧、取放、視覺夾取一項項跑通。這讓我面對客戶時，更能精準判斷什麼做得到、要花多少時間、風險在哪裡。</p>`,
`<a href="pomlo.html">Pomlo</a>｜`
  ];
  document.querySelectorAll('template[data-p]').forEach(function (t) { t.outerHTML = H[t.dataset.p]; });
  if (/^#pomlo$/.test(location.hash)) document.getElementById('pomlo').scrollIntoView();
})();
