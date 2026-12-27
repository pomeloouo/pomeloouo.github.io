/* Pomlo 介紹頁：主題切換、網址、鍵盤。3D 本體在 pomlo-stage.js，跑不動時退回一般可閱讀的頁面。 */
(function () {
  var root = document.documentElement, $ = function (s) { return document.querySelector(s); };
  var slices = [].slice.call(document.querySelectorAll('.slice')), names = slices.map(function (s) { return s.dataset.name; }), N = slices.length;
  var rim = $('.rim'), canvas = $('#stage3d'), back = $('#back'), prev = $('#prev'), next = $('#next'), frontName = $('#frontName');
  var opener = null, stage = null, cur = -1, at = -1 /* 最後看的那瓣，換瓣從這裡接續 */, loading = false, base = document.title, frontK = -1;
  var reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
  /* 正在用 Tab 鍵選標籤時才停下柚子；簡報筆、PITH 的按鍵不算，否則按完柚子會停住不轉 */
  var tabbing = false;
  addEventListener('keydown', function (e) { if (e.key === 'Tab') tabbing = true; else if (/^(Page|Arrow)/.test(e.key)) tabbing = false; }, true);
  addEventListener('pointerdown', function () { tabbing = false; }, true);
  var links = slices.map(function (s, k) {
    var a = rim.children[k];
    a.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || !root.classList.contains('stage')) return; e.preventDefault(); go(k); });
    a.addEventListener('mouseenter', function () { if (stage && cur < 0) stage.hover(k); }); a.addEventListener('focus', function () { if (stage && cur < 0 && tabbing) stage.hover(k); });
    a.addEventListener('mouseleave', function () { if (stage && cur < 0) stage.hover(-1); }); a.addEventListener('blur', function () { if (stage && cur < 0) stage.hover(-1); });
    [].forEach.call(s.children, function (c, i) { c.style.setProperty('--i', Math.min(i, 5)); });
    s.querySelector('h2').tabIndex = -1; return a;
  });

  /* 看過的主題：標籤打勾、果肉轉成紅柚。只留在記憶體，重新整理就是一顆全新的柚子 */
  var seen = {};
  function paint() {
    slices.forEach(function (s, k) { var y = !!seen[s.id]; links[k].classList.toggle('seen', y); if (y) links[k].setAttribute('aria-label', names[k] + '，看過了'); });
    var n = Object.keys(seen).length; $('#count').textContent = n ? '看過 ' + n + '／' + N + ' 瓣' : '';
    frontK = -1;
  }
  function mark(k) { if (seen[slices[k].id]) return; seen[slices[k].id] = 1; paint(); if (stage) stage.refresh(); }
  paint();

  function find(id) {
    var el = id && document.getElementById(id), s = el && el.closest('.slice');
    return s ? { k: slices.indexOf(s), el: el === s ? null : el } : { k: -1 };
  }
  var tall = matchMedia('((max-width:899px) and (max-aspect-ratio:115/100)) or (max-aspect-ratio:85/100)'), pend = null, late = 0;
  canvas.addEventListener('click', function () { if (pend) pend(); });
  function open(k, el) {
    var was = cur; if (k < 0 && was >= 0) at = was; if (was < 0 && k >= 0) opener = document.activeElement; cur = k; root.classList.toggle('open', k >= 0);
    slices.forEach(function (s, i) {
      if (i !== k) { s.classList.remove('on', 'show'); s.querySelectorAll('video').forEach(function (v) { v.pause(); }); }
    });
    document.title = k >= 0 ? names[k] + '｜Pomlo' : base;
    if (stage) stage.select(k);
    if (k < 0) { if (was < 0) return;
      /* 焦點還給打開它的地方；標籤此時還是隱藏的，要先顯示才接得到焦點 */
      var to = opener && opener !== document.body && document.contains(opener) ? opener : links[was]; opener = null;
      setTimeout(function () { if (cur >= 0) return; to.style.visibility = 'visible'; to.focus({ preventScroll: true, focusVisible: tabbing }); if (document.activeElement !== to) { links[was].style.visibility = 'visible'; links[was].focus({ preventScroll: true, focusVisible: tabbing }); } }, 60);
      return; }
    var s = slices[k]; prev.textContent = '← ' + names[(k + N - 1) % N]; next.textContent = names[(k + 1) % N] + ' →';
    s.classList.add('on'); s.scrollTop = 0;
    /* 不等手臂做完：動作進行到一半，文字就先出現 */
    /* 直式螢幕的介紹會蓋住下半個畫面：等手臂快把柚子放到盤子上才滑出來，點一下畫面可以提早看 */
    clearTimeout(late); pend = null; var shown = false, show = function () {
      if (cur !== k || shown) return; shown = true; pend = null; s.classList.add('show'); setTimeout(function () { if (cur === k) mark(k); }, 1500); s.querySelector('h2').focus({ preventScroll: true });
      if (el) reveal(s, el);
    };
    if (stage && !reduced && !el && tall.matches) { pend = show; late = setTimeout(show, 7000); } else setTimeout(show, reduced || !stage ? 0 : was >= 0 ? 700 : 1150);
    if (window.trackEvent) window.trackEvent('slice_open', { slice: s.id, name: names[k] });
  }
  /* 用 offsetTop 算，不受進場位移動畫影響；圖片載入前後各對一次 */
  function reveal(s, el) {
    var at = function () { var y = 0, n = el; while (n && n !== s) { y += n.offsetTop; n = n.offsetParent; } s.scrollTop = y - (innerWidth < 900 && innerHeight > innerWidth ? 30 : 116); };
    at(); if (document.readyState !== 'complete') addEventListener('load', function () { setTimeout(at, 60); }, { once: true });
  }
  function route() { var f = find(location.hash.slice(1)); if (f.k !== cur) open(f.k, f.el); else if (f.el) reveal(slices[f.k], f.el); }
  function go(k) { var u = k >= 0 ? '#' + slices[k].id : location.pathname + location.search;
    history[cur >= 0 && k >= 0 ? 'replaceState' : 'pushState'](null, '', u); route();   /* 瓣與瓣之間不堆紀錄，上一頁直接回到整顆柚子 */
  }

  addEventListener('popstate', function () { if (root.classList.contains('stage')) route(); });
  back.addEventListener('click', function () { go(-1); });
  prev.addEventListener('click', function () { go((cur + N - 1) % N); }); next.addEventListener('click', function () { go((cur + 1) % N); });
  document.querySelectorAll('[data-pick]').forEach(function (b) { b.addEventListener('click', function () { go(stage ? stage.front() : 0); }); });
  document.querySelectorAll('[data-turn]').forEach(function (b) { b.addEventListener('click', function () { if (stage) stage.nudge(+b.dataset.turn); }); });
  /* 點圖在同一頁放大；另開分頁（Ctrl／中鍵）仍照瀏覽器原本的做法 */
  var lb = document.getElementById('lb'), lbImg = lb.querySelector('img'), lbCap = lb.querySelector('figcaption');
  document.querySelectorAll('.slice figure > a').forEach(function (a) { a.addEventListener('click', function (e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || !lb.showModal) return; e.preventDefault();
    var im = a.querySelector('img'), cap = a.parentNode.querySelector('figcaption');
    lbImg.src = a.href; lbImg.alt = im.alt; lbCap.textContent = cap ? cap.textContent : im.alt; lb.showModal(); lb.scrollTo(0, 0);
  }); });
  lb.addEventListener('click', function (e) { if (e.target !== lbImg) lb.close(); });

  /* 簡報筆與 PITH 翻頁：PageDown／PageUp、左右鍵＝換下一瓣／前一瓣，跟畫面下方的按鈕一樣。
     上下鍵、空白鍵、滾輪留給捲動內容。 */
  var TURN = { PageDown: 1, ArrowRight: 1, PageUp: -1, ArrowLeft: -1 };
  function step(d) { var k = cur < 0 ? at : cur; go(k < 0 ? (d > 0 ? 0 : N - 1) : (k + d + N) % N); }
  /* 滑鼠點過影片就放開焦點，不然方向鍵型的簡報筆會變成快轉影片；用鍵盤選到影片時不受影響 */
  document.querySelectorAll('.slice video').forEach(function (v) { v.addEventListener('click', function (e) { if (e.detail) setTimeout(function () { v.blur(); }, 0); }); });
  addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var d = TURN[e.key] || 0, t = e.target;
    /* 用鍵盤操作影片時，左右鍵留給影片；滑鼠點過的已放開焦點，照常換瓣 */
    if (/^Arrow/.test(e.key) && (t.tagName === 'INPUT' || t.tagName === 'VIDEO')) return;
    if (!root.classList.contains('stage')) return;
    if (document.fullscreenElement) { if (d && !e.repeat) { e.preventDefault(); document.exitFullscreen(); } return; }
    if (d && lb.open) { e.preventDefault(); if (e.repeat) return; lb.close(); }
    if (lb.open) return;
    if (e.repeat) { if (d) e.preventDefault(); return; }
    if (e.key === 'Escape' && cur >= 0) return go(-1);
    if (d) { e.preventDefault(); step(d); }
  });
  addEventListener('themechange', function (e) { if (stage) stage.setTheme(e.detail); });

  function flat() { root.classList.remove('stage', 'open', 'ready'); slices.forEach(function (s) { s.classList.remove('on', 'show'); }); document.title = base; cur = -1; if (stage) { stage.select(-1); stage.setActive(false); } }
  function fail() { var f = find(location.hash.slice(1)), k = cur >= 0 ? cur : f.k; root.classList.remove('can3d'); flat(); stage = null; if (k >= 0) (f.k === k && f.el || slices[k]).scrollIntoView(); }
  function load() {
    if (stage) { stage.setActive(true); root.classList.add('ready'); route(); return; }
    if (loading) return; loading = true;
    import('./pomlo-stage.js?v=5').then(function (m) {
      return m.createStage(canvas, {
        assets: 'assets/pomlo/', labels: links, reduced: reduced, seen: function (k) { return !!seen[slices[k].id]; }, theme: function () { return root.getAttribute('data-theme'); }, onpick: go, onlost: fail,
        spinning: function () { var a = document.activeElement; return !(a && a !== document.body && a.closest('.rim,.pick,.hero') && tabbing); },
        onframe: function (p, f, k) { if (pend && k === cur && p > .62) pend(); if (f !== frontK) { frontK = f; frontName.textContent = names[f] + (seen[slices[f].id] ? ' ✓' : ''); } }
      });
    }).then(function (s) { stage = s; window.__stage = s; if (root.classList.contains('stage')) { root.classList.add('ready'); route(); if (cur >= 0) s.select(cur); } else s.setActive(false); }).catch(function (e) { console.error(e); fail(); });
  }
  if (root.classList.contains('stage')) { route(); load(); }
})();
