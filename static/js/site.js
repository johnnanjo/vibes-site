(function () {
  var d = document, dr = d.getElementById('drawer');
  function open(e) { if (!dr) return; if (e) e.preventDefault(); dr.hidden = false; d.body.style.overflow = 'hidden'; var c = dr.querySelector('[data-close-menu]'); if (c) c.focus(); }
  function close() { if (!dr) return; dr.hidden = true; d.body.style.overflow = ''; }
  [].forEach.call(d.querySelectorAll('[data-open-menu]'), function (b) { b.addEventListener('click', open); });
  [].forEach.call(d.querySelectorAll('[data-close-menu]'), function (b) { b.addEventListener('click', close); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  if (dr) dr.addEventListener('click', function (e) { var a = e.target.closest('a'); if (a && a.getAttribute('href').charAt(0) === '#') close(); });

  // A cached event page can outlive the broadcast day in Japan.
  d.querySelectorAll('[data-live-date]').forEach(function (label) {
    var day = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    if (label.dataset.liveDate !== day) label.textContent = '配信映像';
  });

  /* language links keep the current page */
  var m = location.pathname.match(/^\/(en|ko|zh|vi)(\/|$)/), pre = m ? '/' + m[1] : '', rest = location.pathname.slice(pre.length) || '/';
  [].forEach.call(d.querySelectorAll('[data-langs] a'), function (a) { var p = a.getAttribute('data-prefix'); a.href = p + rest + location.search; if (p === pre) a.className = 'cur'; });

  /* day tabs (home calendar) */
  [].forEach.call(d.querySelectorAll('[data-daytabs]'), function (box) {
    var tabs = box.querySelectorAll('[data-day]');
    [].forEach.call(tabs, function (t) {
      t.addEventListener('click', function () {
        [].forEach.call(tabs, function (x) { x.setAttribute('aria-selected', x === t ? 'true' : 'false'); });
        [].forEach.call(box.querySelectorAll('[data-daypanel]'), function (p) { p.hidden = p.getAttribute('data-daypanel') !== t.getAttribute('data-day'); });
      });
    });
  });

  /* desktop-only LINE button in header */
  if (matchMedia('(min-width:900px)').matches) [].forEach.call(d.querySelectorAll('[data-desk]'), function (a) { a.style.display = ''; });


  const ticker = d.querySelector('.vb-ticker');
  if (ticker) {
    const track = ticker.querySelector('.vb-ticker-track');
    const group = track.firstElementChild;
    const toggle = ticker.querySelector('button');
    const copy = group.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelectorAll('a').forEach(a => a.tabIndex = -1);
    track.append(copy);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const viewport = track.parentElement;
    const pxPerSecond = 48;
    function measureTicker() {
      const lead = Math.max(0, viewport.clientWidth - 14);
      track.style.setProperty('--lead', lead + 'px');
      track.style.setProperty('--entry', lead / pxPerSecond + 's');
      track.style.setProperty('--speed', Math.max(1, group.offsetWidth / pxPerSecond) + 's');
    }
    function setTickerState(active, paused) {
      ticker.classList.toggle('running', active);
      ticker.classList.toggle('paused', paused);
      const playing = active && !paused;
      toggle.textContent = playing ? 'Ⅱ' : '▶';
      toggle.setAttribute('aria-label', playing ? '速報を一時停止' : '速報を再生');
    }
    function startTicker() {
      setTickerState(!motion.matches, false);
      measureTicker();
    }
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      if (!ticker.classList.contains('running')) {
        viewport.scrollLeft = 0;
        setTickerState(true, false);
        measureTicker();
      } else {
        setTickerState(true, !ticker.classList.contains('paused'));
      }
    });
    startTicker();
    if (motion.addEventListener) motion.addEventListener('change', startTicker);
    else motion.addListener(startTicker);
    if (window.ResizeObserver) {
      const observer = new ResizeObserver(measureTicker);
      observer.observe(group);
      observer.observe(viewport);
    } else window.addEventListener('resize', measureTicker);
  }
  /* service worker-free PWA: nothing else needed */
})();
