/* =========================================================
   AutoVerse — app shell: header, drawer, footer, compare tray,
   search palette, guided tour, keyboard shortcuts, routes.
   ========================================================= */

const NAV = [
  ['/cars', 'car', 'Showroom'],
  ['/parts', 'box', 'Spare Parts'],
  ['/tools', 'calc', 'Smart Tools'],
  ['/compare', 'compare', 'Compare'],
  ['/showrooms', 'pin', 'Showrooms'],
];

function applySettings() {
  const s = settings();
  const dark = s.theme === 'dark' || (s.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.font = s.font || 'm';
  if (s.motion) root.dataset.motion = 'reduce'; else delete root.dataset.motion;
  $('meta[name=theme-color]').content = dark ? '#171a21' : '#ffffff';
  const tb = $('#themeBtn');
  if (tb) { tb.innerHTML = icon(dark ? 'sun' : 'moon'); tb.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode'); tb.title = (dark ? 'Light mode' : 'Dark mode') + ' (D)'; }
}
function toggleTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  Store.set('settings', { ...settings(), theme: dark ? 'light' : 'dark' });
  applySettings();
  Router.resolve(); // redraw charts in the new colours
}

function renderShell() {
  $('#header').innerHTML = `<div class="container">
    <button class="icon-btn menu-toggle" id="menuBtn" aria-label="Open menu" aria-expanded="false" aria-controls="drawer">${icon('menu')}</button>
    <a href="#/" class="logo" aria-label="AutoVerse home">${brandLogo()}</a>
    <nav class="nav" id="mainNav" aria-label="Main">${NAV.map(([h, ic, l]) => `<a href="#${h}" data-nav="${h}">${icon(ic, 17)}<span>${l}</span></a>`).join('')}</nav>
    <div class="header-actions">
      <button class="search-trigger" id="searchBtn" aria-label="Search (press /)">${icon('search', 18)}<span class="lbl">Search cars & parts…</span><kbd>/</kbd></button>
      ${I18N.menu()}
      <button class="icon-btn" id="themeBtn"></button>
      <a class="icon-btn" href="#/wishlist" id="wishBtn" aria-label="Wishlist">${icon('heart')}<span class="count-badge" id="wishCount"></span></a>
      <a class="icon-btn" href="#/cart" id="cartBtn" aria-label="Cart">${icon('cart')}<span class="count-badge" id="cartCount"></span></a>
      <div class="dropdown" id="acct">
        <button class="icon-btn" id="acctBtn" aria-label="Account menu" aria-haspopup="true" aria-expanded="false">${icon('user')}</button>
        <div class="dropdown-menu" role="menu">
          <div id="acctHead"></div>
          <a role="menuitem" href="#/garage">${icon('garage', 18)} My Garage <span class="grow"></span><span class="muted small" id="garageName"></span></a>
          <a role="menuitem" href="#/orders">${icon('truck', 18)} My orders</a>
          <a role="menuitem" href="#/bookings">${icon('calendar', 18)} My test drives</a>
          <a role="menuitem" href="#/wishlist">${icon('heart', 18)} Wishlist</a>
          <hr>
          <a role="menuitem" href="#/settings">${icon('settings', 18)} Settings</a>
          <a role="menuitem" href="#/help">${icon('help', 18)} Help & FAQ</a>
          <a role="menuitem" href="#/about">${icon('info', 18)} About project</a>
          <hr>
          <a role="menuitem" href="#/admin">${icon('chart', 18)} Dealer panel</a>
          <div id="acctFoot"></div>
        </div>
      </div>
    </div></div>`;

  $('#drawer').innerHTML = `<div class="row between" style="margin-bottom:14px"><a href="#/" class="logo" aria-label="AutoVerse home">${brandLogo()}</a><button class="icon-btn" id="drawerClose" aria-label="Close menu">${icon('x')}</button></div>
    <nav aria-label="Mobile">${[['/', 'home', 'Home'], ...NAV, ['/garage', 'garage', 'My Garage'], ['/orders', 'truck', 'My orders'], ['/bookings', 'calendar', 'My test drives'], ['/wishlist', 'heart', 'Wishlist'], ['/settings', 'settings', 'Settings'], ['/help', 'help', 'Help & FAQ'], ['/admin', 'chart', 'Dealer panel']]
      .map(([h, ic, l]) => `<a href="#${h}" data-nav="${h}">${icon(ic, 20)} ${l}</a>`).join('')}</nav>`;

  $('#footer').innerHTML = `<div class="container"><div class="footer-grid">
    <div><a href="#/" class="logo on-dark" aria-label="AutoVerse home">${brandLogo()}</a>
      <p class="small" style="margin-top:12px;max-width:340px">Cars from the Gulf, Europe, Japan and Asia — plus every spare part they need. Pakistan’s car lovers’ one-stop shop.</p>
      <p class="small">Made by <b style="color:#fff">Azhan Masood</b> (62914) & <b style="color:#fff">Sheikh Saim Abdullah</b> (63482) · HCI Project</p></div>
    <div><h4>Showroom</h4><ul>${Object.entries(REGIONS).map(([k, r]) => `<li><a href="#/cars?region=${k}">${r.flag} ${r.label}</a></li>`).join('')}<li><a href="#/compare">Compare cars</a></li></ul></div>
    <div><h4>Parts & tools</h4><ul><li><a href="#/parts">Spare parts</a></li><li><a href="#/garage">My Garage</a></li><li><a href="#/tools?tab=emi">EMI calculator</a></li><li><a href="#/tools?tab=duty">Import duty</a></li><li><a href="#/tools?tab=quiz">Car finder quiz</a></li></ul></div>
    <div><h4>Support</h4><ul><li><a href="#/help">Help & FAQ</a></li><li><a href="#/showrooms">Showrooms</a></li><li><a href="#/settings">Settings</a></li><li><a href="#/about">About</a></li></ul></div>
  </div><div class="footer-bottom"><span>© 2026 AutoVerse · Prices are approximate estimates for demonstration.</span><span>Photos: Wikimedia Commons contributors (CC licences) · Maps © OpenStreetMap</span></div></div>`;

  // header wiring
  $('#searchBtn').onclick = () => Palette.open();
  $('#themeBtn').onclick = toggleTheme;
  I18N.wireMenu();
  const acct = $('#acct');
  $('#acctBtn').onclick = (e) => { e.stopPropagation(); const open = acct.classList.toggle('open'); $('#acctBtn').setAttribute('aria-expanded', open); if (open) $('.dropdown-menu a', acct).focus(); };
  document.addEventListener('click', (e) => { if (!acct.contains(e.target)) { acct.classList.remove('open'); $('#acctBtn').setAttribute('aria-expanded', 'false'); } });
  acct.addEventListener('keydown', (e) => {
    const items = $$('.dropdown-menu a', acct); const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    if (e.key === 'Escape') { acct.classList.remove('open'); $('#acctBtn').focus(); }
  });
  const openDrawer = (on) => { $('#drawer').classList.toggle('show', on); $('#drawerBackdrop').classList.toggle('show', on); $('#menuBtn').setAttribute('aria-expanded', on); if (on) $('#drawerClose').focus(); };
  $('#menuBtn').onclick = () => openDrawer(true);
  $('#drawerClose').onclick = () => openDrawer(false);
  $('#drawerBackdrop').onclick = () => { openDrawer(false); $$('.filters.show').forEach((f) => f.classList.remove('show')); };
  $$('#drawer a').forEach((a) => a.addEventListener('click', () => openDrawer(false)));
  applySettings();
  updateBadges();
}

function updateBadges() {
  const cc = Cart.count(), wc = Wish.count();
  const c = $('#cartCount'), w = $('#wishCount');
  if (c) { c.textContent = cc || ''; c.dataset.n = cc; $('#cartBtn').setAttribute('aria-label', `Cart, ${cc} item${cc === 1 ? '' : 's'}`); }
  if (w) { w.textContent = wc || ''; w.dataset.n = wc; $('#wishBtn').setAttribute('aria-label', `Wishlist, ${wc} saved`); }
  renderAccount();
  const g = Garage.active(); const gn = $('#garageName');
  if (gn) gn.textContent = g ? g.model : '';
  // compare tray
  const ids = Compare.get(); const tray = $('#compareTray');
  const onCompare = Router.parse().path === '/compare';
  tray.classList.toggle('show', ids.length > 0 && !onCompare);
  tray.innerHTML = ids.length ? `${icon('compare', 20)}<b>${ids.length}/3</b>
    <div class="slots">${ids.map((id) => `<span class="slot">${esc(DB.car(id).make + ' ' + DB.car(id).model)}</span>`).join('')}</div>
    <a class="btn btn-primary btn-sm" href="#/compare" ${ids.length < 2 ? 'aria-disabled="true" title="Pick at least 2 cars"' : ''}>Compare${ids.length < 2 ? ' (add 1 more)' : ' now'}</a>
    <button class="btn btn-ghost btn-sm" id="trayClear" aria-label="Clear compare list">${icon('x', 16)}</button>` : '';
  const tc = $('#trayClear'); if (tc) tc.onclick = () => { Compare.clear(); $$('[data-cmp]').forEach((x) => (x.checked = false)); };
}

function renderAccount() {
  const u = Auth.user(), h = $('#acctHead'), f = $('#acctFoot'), b = $('#acctBtn');
  if (!h) return;
  const key = u ? u.email + (u.picture || '') : '-';
  if (h.dataset.k === key) return;
  h.dataset.k = key;
  b.innerHTML = u ? Auth.avatar(u, 28) : icon('user');
  b.setAttribute('aria-label', u ? `Account menu, signed in as ${u.name}` : 'Account menu, not signed in');
  h.innerHTML = u
    ? `<div class="acct-head">${Auth.avatar(u, 38)}<div><b>${esc(u.name)}</b><span class="muted small">${esc(u.email)}</span></div></div>`
    : `<div class="acct-head guest"><div><b>Hello, guest</b><span class="muted small">Sign in to sync your garage & orders</span></div></div>
       <div class="acct-cta"><a role="menuitem" class="btn btn-primary btn-sm" href="#/login">Sign in</a><a role="menuitem" class="btn btn-outline btn-sm" href="#/login?tab=signup">Create account</a></div>`;
  h.insertAdjacentHTML('beforeend', '<hr>');
  f.innerHTML = u ? `<hr><a role="menuitem" href="#" id="signOut">${icon('logout', 18)} Sign out</a>` : '';
  const so = $('#signOut'); if (so) so.onclick = (e) => { e.preventDefault(); $('#acct').classList.remove('open'); Auth.logout(); renderAccount(); };
}

/* ---------------- Search palette (Ctrl+K or /) ---------------- */
const Palette = {
  open() {
    if (Modal.isOpen) return;
    const recent = Store.get('searches', []);
    const el = Modal.open({
      title: '<span class="sr-only">Search</span>', size: 'lg palette',
      body: `<div class="palette-input">${icon('search', 22)}<label class="sr-only" for="palQ">Search cars, parts and pages</label><input id="palQ" type="search" autocomplete="off" placeholder="Search cars, parts, pages… e.g. “terrain”, “oil filter”, “emi”" autofocus aria-controls="palRes"></div>
        <div class="palette-results" id="palRes" role="listbox"></div>
        <div class="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div>`,
    });
    el.closest('.modal-backdrop').style.placeItems = 'start center';
    el.style.marginTop = '8vh';
    const inp = $('#palQ', el), res = $('#palRes', el);
    let items = [], sel = 0;
    const hl = (t, q) => (q ? esc(t).replace(new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>') : esc(t));
    const pages = [['Showroom — all cars', '/cars', 'car'], ['Spare parts store', '/parts', 'box'], ['Compare cars', '/compare', 'compare'], ['EMI / car finance calculator', '/tools?tab=emi', 'calc'], ['Import duty estimator', '/tools?tab=duty', 'globe'], ['Fuel cost calculator', '/tools?tab=fuel', 'fuel'], ['Which car suits me? (quiz)', '/tools?tab=quiz', 'quiz'], ['My Garage', '/garage', 'garage'], ['My orders', '/orders', 'truck'], ['My test drives', '/bookings', 'calendar'], ['Wishlist', '/wishlist', 'heart'], ['Cart', '/cart', 'cart'], ['Showrooms map', '/showrooms', 'pin'], ['Settings — dark mode, currency, text size', '/settings', 'settings'], ['Help & FAQ', '/help', 'help'], ['Dealer panel', '/admin', 'chart']];
    const draw = () => {
      const q = inp.value.trim().toLowerCase();
      let html = '';
      items = [];
      if (!q) {
        if (recent.length) { html += '<div class="grp">Recent searches</div>'; recent.forEach((r) => { items.push({ type: 'term', v: r }); html += `<div class="palette-item" role="option" data-i="${items.length - 1}"><span class="pi-ic">${icon('clock', 18)}</span>${esc(r)}</div>`; }); }
        html += '<div class="grp">Quick links</div>';
        pages.slice(0, 7).forEach(([l, h, ic]) => { items.push({ type: 'page', h, l }); html += `<div class="palette-item" role="option" data-i="${items.length - 1}"><span class="pi-ic">${icon(ic, 18)}</span>${l}</div>`; });
      } else {
        const words = q.split(/\s+/);
        const match = (s) => words.every((w) => s.toLowerCase().includes(w));
        const cars = DB.cars.filter((c) => match([c.year, c.make, c.model, c.variant, c.body, c.fuel, REGIONS[c.region].label].join(' '))).slice(0, 6);
        const parts = DB.parts.filter((p) => match([p.name, p.brand, p.partNo, p.cat].join(' '))).slice(0, 6);
        const pg = pages.filter(([l]) => match(l)).slice(0, 4);
        // Smart search: understood a sentence like "suv under 1 crore"
        const sp = SmartSearch.parse(inp.value);
        if (SmartSearch.isSmart(sp)) { items.push({ type: 'smart', q: inp.value.trim() }); html += `<div class="grp">Smart search</div><div class="palette-item" role="option" data-i="${items.length - 1}"><span class="pi-ic">${icon('sparkle', 18)}</span><div class="grow"><div>Find cars: <b>${sp.chips.map(esc).join(' · ')}</b></div><div class="small muted">${filterCars(sp.q).length} matching car${filterCars(sp.q).length === 1 ? "" : "s"}</div></div></div>`; }
        if (cars.length) { html += `<div class="grp">Cars (${cars.length})</div>`; cars.forEach((c) => { items.push({ type: 'page', h: '/car/' + c.id, l: carName(c) }); html += `<div class="palette-item" role="option" data-i="${items.length - 1}">${Img.tag(c.img, c.must, 0, '', carName(c))}<div class="grow"><div>${hl(carName(c), words[0])}</div><div class="small muted">${esc(c.variant)} · ${REGIONS[c.region].flag}</div></div><b class="small">${money(c.pkr, { short: true })}</b></div>`; }); }
        if (parts.length) { html += `<div class="grp">Spare parts (${parts.length})</div>`; parts.forEach((p) => { items.push({ type: 'page', h: '/part/' + p.id, l: p.name }); html += `<div class="palette-item" role="option" data-i="${items.length - 1}"><span class="pi-ic">${icon(PART_CATEGORIES.find((c) => c.id === p.cat).icon, 18)}</span><div class="grow"><div>${hl(p.name, words[0])}</div><div class="small muted">${esc(p.brand)} · #${esc(p.partNo)}</div></div><b class="small">${money(p.pkr)}</b></div>`; }); }
        if (pg.length) { html += '<div class="grp">Pages</div>'; pg.forEach(([l, h, ic]) => { items.push({ type: 'page', h, l }); html += `<div class="palette-item" role="option" data-i="${items.length - 1}"><span class="pi-ic">${icon(ic, 18)}</span>${hl(l, words[0])}</div>`; }); }
        items.push({ type: 'all', q: inp.value.trim() });
        html += `<div class="grp">More</div><div class="palette-item" role="option" data-i="${items.length - 1}"><span class="pi-ic">${icon('search', 18)}</span>See all cars matching “${esc(inp.value.trim())}”</div>`;
        if (!cars.length && !parts.length && !pg.length && !SmartSearch.isSmart(sp)) html = `<div class="empty" style="margin:8px;border:0"><p>No results for “${esc(inp.value)}”.<br>Try “Corolla”, “brake”, or “hybrid”.</p></div>` + html.slice(html.indexOf('<div class="grp">More'));
      }
      res.innerHTML = html;
      sel = 0; mark();
      Img.hydrate(res);
      $$('.palette-item', res).forEach((it) => { it.onclick = () => go(+it.dataset.i); it.onmousemove = () => { sel = +it.dataset.i; mark(false); }; });
    };
    const mark = (scroll = true) => $$('.palette-item', res).forEach((it) => { const on = +it.dataset.i === sel; it.setAttribute('aria-selected', on); if (on && scroll) it.scrollIntoView({ block: 'nearest' }); });
    const go = (i) => {
      const it = items[i]; if (!it) return;
      const q = inp.value.trim();
      if (q) Store.set('searches', [q, ...recent.filter((r) => r !== q)].slice(0, 5));
      if (it.type === 'term') { inp.value = it.v; draw(); return; }
      Modal.close();
      if (it.type === 'smart') return SmartSearch.go(it.q);
      if (it.type === 'all') Router.go('/cars?q=' + encodeURIComponent(it.q)); else Router.go(it.h);
    };
    inp.oninput = draw;
    inp.onkeydown = (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); mark(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); mark(); }
      if (e.key === 'Enter') { e.preventDefault(); go(sel); }
    };
    draw();
  },
};

/* ---------------- Guided tour (first visit) ---------------- */
const Tour = {
  steps: [
    { el: '#searchBtn', title: 'Search anything', text: 'Find any car, part or page in one place. Shortcut: press <kbd>/</kbd> on your keyboard.' },
    { el: '[data-nav="/cars"]', alt: '#menuBtn', title: 'Car showroom', text: 'Browse 65 cars from the Gulf, Europe, Japan and Asia. Filter, sort and compare up to 3.' },
    { el: '[data-nav="/parts"]', alt: '#menuBtn', title: 'Spare parts that fit', text: 'Tell us your car once — every part then shows if it fits. No more wrong orders.' },
    { el: '[data-nav="/tools"]', alt: '#menuBtn', title: 'Smart tools', text: 'EMI, import duty, fuel cost and a quiz that finds the right car for you.' },
    { el: '#botBtn', title: 'Ask the AI assistant', text: 'Not sure what to buy? Ask in your own words — e.g. “family car under 1 crore” or “brake pads for my Corolla”.' },
    { el: '#themeBtn', title: 'Light or dark', text: 'Prefer a darker screen at night? Switch here (or press <kbd>D</kbd>). More options in Settings.' },
    { el: '#acctBtn', title: 'Your account', text: 'My Garage, orders, test drives, settings, help — and the dealer panel — live here.' },
  ],
  i: 0,
  start() {
    this.end(true);
    this.i = 0;
    const ov = document.createElement('div');
    ov.className = 'tour-overlay'; ov.id = 'tour';
    ov.innerHTML = '<div class="tour-hole" id="tourHole"></div>';
    const pop = document.createElement('div');
    pop.className = 'tour-pop'; pop.id = 'tourPop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true'); pop.setAttribute('aria-labelledby', 'tourT');
    document.body.append(ov, pop);
    this.keys = (e) => { if (e.key === 'Escape') this.end(); if (e.key === 'ArrowRight') this.next(); if (e.key === 'ArrowLeft') this.prev(); };
    document.addEventListener('keydown', this.keys);
    this.onResize = () => this.show();
    window.addEventListener('resize', this.onResize);
    window.scrollTo(0, 0);
    this.show();
  },
  show() {
    const s = this.steps[this.i];
    let target = $(s.el);
    if (!target || !target.offsetParent) target = s.alt ? $(s.alt) : null;
    const hole = $('#tourHole'), pop = $('#tourPop');
    if (!hole) return;
    const r = target ? target.getBoundingClientRect() : { left: innerWidth / 2, top: 120, width: 0, height: 0, bottom: 120 };
    Object.assign(hole.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
    pop.innerHTML = `<div class="row between" style="margin-bottom:8px"><span class="small muted">Step ${this.i + 1} of ${this.steps.length}</span><button class="link-btn small" data-skip>Skip tour</button></div>
      <h3 id="tourT">${s.title}</h3><p class="muted small" style="margin-bottom:14px">${s.text}</p>
      <div class="row between"><div class="dots">${this.steps.map((_, k) => `<i class="${k === this.i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="row" style="gap:6px">${this.i ? '<button class="btn btn-ghost btn-sm" data-prev>Back</button>' : ''}<button class="btn btn-primary btn-sm" data-next>${this.i === this.steps.length - 1 ? 'Finish' : 'Next'}</button></div></div>`;
    const pw = Math.min(330, innerWidth - 24);
    pop.style.left = clamp(r.left + r.width / 2 - pw / 2, 12, innerWidth - pw - 12) + 'px';
    pop.style.top = r.bottom + 18 + 'px';
    $('[data-next]', pop).onclick = () => this.next();
    const pv = $('[data-prev]', pop); if (pv) pv.onclick = () => this.prev();
    $('[data-skip]', pop).onclick = () => this.end();
    $('[data-next]', pop).focus();
  },
  next() { if (this.i < this.steps.length - 1) { this.i++; this.show(); } else this.end(); },
  prev() { if (this.i > 0) { this.i--; this.show(); } },
  end(silent) {
    $('#tour')?.remove(); $('#tourPop')?.remove();
    if (this.keys) document.removeEventListener('keydown', this.keys);
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.keys = null;
    if (!silent) { Store.set('tourDone', true); toast('You’re all set! Press <kbd>?</kbd> anytime to see shortcuts.', { type: 'info' }); }
  },
};

/* ---------------- Keyboard shortcuts ---------------- */
function showShortcuts() {
  if (Modal.isOpen) return;
  Modal.open({ title: `${icon('keyboard')} Keyboard shortcuts`, size: 'sm', body: `<table class="spec-table">
    <tr><th><kbd>/</kbd> or <kbd>Ctrl</kbd>+<kbd>K</kbd></th><td>Search</td></tr><tr><th><kbd>G</kbd> <kbd>H</kbd></th><td>Home</td></tr>
    <tr><th><kbd>G</kbd> <kbd>C</kbd></th><td>Cars showroom</td></tr><tr><th><kbd>G</kbd> <kbd>P</kbd></th><td>Spare parts</td></tr>
    <tr><th><kbd>G</kbd> <kbd>T</kbd></th><td>Smart tools</td></tr><tr><th><kbd>D</kbd></th><td>Dark / light mode</td></tr>
    <tr><th><kbd>?</kbd></th><td>This list</td></tr><tr><th><kbd>Esc</kbd></th><td>Close dialogs</td></tr></table>` });
}
let gPressed = 0;
document.addEventListener('keydown', (e) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
  if (e.key === 'Escape' && Modal.isOpen) { e.preventDefault(); Modal.close(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); Palette.open(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || Modal.isOpen || $('#tour')) return;
  if (e.key === '/') { e.preventDefault(); Palette.open(); }
  else if (e.key === '?') showShortcuts();
  else if (e.key.toLowerCase() === 'd') toggleTheme();
  else if (e.key.toLowerCase() === 'g') gPressed = Date.now();
  else if (Date.now() - gPressed < 1200) {
    const map = { h: '/', c: '/cars', p: '/parts', t: '/tools' };
    if (map[e.key.toLowerCase()]) Router.go(map[e.key.toLowerCase()]);
    gPressed = 0;
  }
});

/* ---------------- Routes ---------------- */
Router.add('/', Pages.home);
Router.add('/cars', Pages.cars);
Router.add('/car/:id', Pages.car);
Router.add('/compare', Pages.compare);
Router.add('/showrooms', Pages.showrooms);
Router.add('/parts', Pages.parts);
Router.add('/part/:id', Pages.part);
Router.add('/cart', Pages.cart);
Router.add('/checkout', Pages.checkout);
Router.add('/garage', Pages.garage);
Router.add('/orders', Pages.orders);
Router.add('/bookings', Pages.bookings);
Router.add('/wishlist', Pages.wishlist);
Router.add('/tools', Pages.tools);
Router.add('/settings', Pages.settings);
Router.add('/help', Pages.help);
Router.add('/about', Pages.about);
Router.add('/admin', Pages.admin);
Router.add('/login', Pages.login);

let lastPath = null;
function onRoute() {
  while (Modal.isOpen) Modal.close();
  $$('.filters.show').forEach((f) => f.classList.remove('show'));
  $('#drawerBackdrop').classList.remove('show');
  const { path } = Router.parse();
  document.body.classList.toggle('auth-mode', path === '/login');
  const pathChanged = path !== lastPath;
  lastPath = path;
  Router.resolve();
  // highlight current section in nav
  $$('[data-nav]').forEach((a) => {
    const h = a.dataset.nav;
    const on = h === '/' ? path === '/' : path === h || path.startsWith(h.replace(/s$/, '') + '/') || (h === '/cars' && path.startsWith('/car/')) || (h === '/parts' && path.startsWith('/part/'));
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (pathChanged) { window.scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }
  updateBadges();
  // first-visit guided tour starts once the user reaches the store (not on the login screen)
  if (path !== '/login' && !Store.get('tourDone') && !Tour.pending) { Tour.pending = true; setTimeout(() => { if (Router.parse().path !== '/login') Tour.start(); else Tour.pending = false; }, 900); }
}

/* ---------------- Boot ---------------- */
DB.init();
I18N.init();
renderShell();
Bot.init();
Bus.on('store', updateBadges);
// header gets a soft shadow once the page is scrolled
window.addEventListener('scroll', () => { const h = document.getElementById('header'); if (h) h.classList.toggle('scrolled', scrollY > 8); }, { passive: true });
Bus.on('rerender', () => Router.resolve());
window.addEventListener('hashchange', onRoute);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => settings().theme === 'system' && applySettings());
// Very first visit: welcome screen with the car intro (guests can skip it)
if (!Store.get('welcomed') && !Auth.user() && (Router.parse().path === '/' )) { Store.set('welcomed', true); history.replaceState(null, '', '#/login'); }
else Store.set('welcomed', true);
onRoute();
