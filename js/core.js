/* =========================================================
   AutoVerse — core helpers
   Store (localStorage), money formatting, router, images,
   toast + undo, modal + confirm, pagination, icons.
   ========================================================= */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = (s) => String(s).toLowerCase().trim();
const uid = (p = 'AV') => p + '-' + Math.random().toString(36).slice(2, 7).toUpperCase() + Date.now().toString().slice(-3);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/* ---------------- Event bus ---------------- */
const Bus = {
  map: {},
  on(evt, fn) { (this.map[evt] ||= []).push(fn); },
  emit(evt, data) { (this.map[evt] || []).forEach((fn) => fn(data)); },
};

/* ---------------- Storage ---------------- */
const Store = {
  get(k, d) { try { const v = localStorage.getItem('av_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('av_' + k, JSON.stringify(v)); } catch (e) { console.warn('Storage full', e); } Bus.emit('store', k); },
  del(k) { localStorage.removeItem('av_' + k); Bus.emit('store', k); },
};

/* ---------------- Database (seed + admin edits) ---------------- */
const DATA_VERSION = 3;
const DB = {
  init() {
    if (Store.get('dataVersion') !== DATA_VERSION) {
      Store.set('db_cars', CARS);
      Store.set('db_parts', PARTS);
      Store.set('dataVersion', DATA_VERSION);
    }
    this.cars = Store.get('db_cars', CARS).map(DB.prepCar);
    this.parts = Store.get('db_parts', PARTS);
  },
  prepCar(c) { return { ...c, key: modelKey(c.make, c.model), pkr: toPKR(c.price) }; },
  saveCars() { Store.set('db_cars', this.cars.map(({ key, pkr, ...rest }) => rest)); },
  saveParts() { Store.set('db_parts', this.parts); },
  car(id) { return this.cars.find((c) => c.id === id); },
  part(id) { return this.parts.find((p) => p.id === id); },
  reset() { Store.set('dataVersion', 0); },
};
const modelKey = (make, model) => slug(make + '-' + model);

/* ---------------- Money ---------------- */
const RATES = { PKR: 1, SAR: 75, AED: 76.5, USD: 281, EUR: 325 }; // PKR per 1 unit (Dec 2026 approx.)
const CUR_LABEL = { PKR: 'Rs', SAR: 'SAR', AED: 'AED', USD: '$', EUR: '€' };
const toPKR = (p) => Math.round(p.amt * (RATES[p.cur] || 1));
const settings = () => Store.get('settings', { theme: 'light', font: 'm', currency: 'PKR', motion: false });

function money(pkr, opts = {}) {
  const cur = opts.cur || settings().currency;
  const v = pkr / RATES[cur];
  if (cur === 'PKR') {
    if (opts.short && v >= 1e7) return 'Rs ' + (v / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' crore';
    if (opts.short && v >= 1e5) return 'Rs ' + (v / 1e5).toFixed(1).replace(/\.0$/, '') + ' lacs';
    return 'Rs ' + Math.round(v).toLocaleString('en-PK');
  }
  const n = Math.round(v).toLocaleString('en-US');
  return cur === 'USD' || cur === 'EUR' ? CUR_LABEL[cur] + n : CUR_LABEL[cur] + ' ' + n;
}
const marketPrice = (p) => (p.cur === 'PKR' ? '' : `${CUR_LABEL[p.cur]}${p.cur === 'EUR' ? '' : ' '}${p.amt.toLocaleString('en-US')}`);
const num = (n) => Number(n).toLocaleString('en-PK');

/* ---------------- Router (hash based) ---------------- */
const Router = {
  routes: [],
  add(pattern, handler) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    this.routes.push({ re, keys, handler, pattern });
  },
  parse() {
    const raw = location.hash.slice(1) || '/';
    const [path, qs] = raw.split('?');
    return { path, query: Object.fromEntries(new URLSearchParams(qs || '')) };
  },
  go(path) { location.hash = path; },
  setQuery(obj, replace = true) {
    const { path, query } = this.parse();
    const q = { ...query, ...obj };
    Object.keys(q).forEach((k) => (q[k] === '' || q[k] == null || q[k] === false) && delete q[k]);
    const s = new URLSearchParams(q).toString();
    const url = '#' + path + (s ? '?' + s : '');
    if (replace) { history.replaceState(null, '', url); this.resolve(); } else location.hash = url.slice(1);
  },
  resolve() {
    if (window.__pageCleanup) { const f = window.__pageCleanup; window.__pageCleanup = null; f(); }
    const { path, query } = this.parse();
    for (const r of this.routes) {
      const m = path.match(r.re);
      if (m) {
        const params = {};
        r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
        return r.handler(params, query);
      }
    }
    return Pages.notFound();
  },
};

/* ---------------- Real photos from Wikimedia Commons ----------------
   The browser asks the free Wikimedia Commons API for photos that match
   the car / part name, then caches the result in localStorage so the
   next visit is instant. If there is no internet, a drawn placeholder
   is shown instead. */
const Img = {
  cache: null,
  inflight: {},
  queue: [],
  active: 0,
  MAX: 4,
  load() { if (!this.cache) this.cache = Store.get('imgcache', {}); },
  save: debounce(() => { try { localStorage.setItem('av_imgcache', JSON.stringify(Img.cache)); } catch {} }, 600),
  get(q, must) {
    this.load();
    const key = q + '|' + (must || '');
    const local = typeof LOCAL_IMAGES !== 'undefined' && LOCAL_IMAGES[key] && LOCAL_IMAGES[key].length ? LOCAL_IMAGES[key] : null;
    // 1) photos fetched earlier and cached in this browser
    if (this.cache[key]) return Promise.resolve(this.cache[key]);
    if (this.inflight[key]) return this.inflight[key];
    // 2) live photos from Wikimedia; 3) if offline / nothing found, photos downloaded into the project folder
    const p = new Promise((resolve) => this.queue.push({ q, must, key, resolve: (list) => resolve(list.length >= (local ? local.length : 1) ? list : local || list) }));
    this.inflight[key] = p;
    this.pump();
    return p;
  },
  pump() {
    while (this.active < this.MAX && this.queue.length) {
      const job = this.queue.shift();
      this.active++;
      this.fetch(job.q, job.must)
        .then((list) => { if (list.length) { this.cache[job.key] = list; this.save(); } job.resolve(list); })
        .catch(() => job.resolve([]))
        .finally(() => { this.active--; delete this.inflight[job.key]; this.pump(); });
    }
  },
  commonsURL: (q) => 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*' +
    '&generator=search&gsrnamespace=6&gsrlimit=40&gsrsearch=' + encodeURIComponent(q + ' filetype:bitmap') +
    '&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiextmetadatafilter=Artist|LicenseShortName&iiurlwidth=960',
  wikiURL: (q) => 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1' +
    '&generator=search&gsrlimit=1&gsrsearch=' + encodeURIComponent(q) + '&prop=pageimages|info&inprop=url&piprop=thumbnail&pithumbsize=960',
  /* 3) live search: Wikimedia Commons photos, then the Wikipedia article photo as a fallback */
  async fetch(q, must) {
    let list = [];
    try { const r = await fetch(this.commonsURL(q)); if (r.ok) list = this.filterPages(await r.json(), must); } catch {}
    if (!list.length) {
      try { const r = await fetch(this.wikiURL(q.replace(/\b(19|20)\d\d\b/g, '').trim())); if (r.ok) list = this.wikiPages(await r.json()); } catch {}
    }
    return list;
  },
  wikiPages(data) {
    return Object.values(data?.query?.pages || {}).filter((p) => p.thumbnail).map((p) => ({ title: p.title, src: p.thumbnail.source, page: p.fullurl, artist: 'Wikipedia', license: 'see source' }));
  },
  filterPages(data, must) {
    const pages = Object.values(data?.query?.pages || {}).sort((a, b) => a.index - b.index);
    // For cars we want clean exterior shots; for parts any clear photo is fine.
    const bad = must
      ? /logo|emblem|badge|\bicon|\bmap\b|diagram|engine bay|engine room|dashboard|interior|cockpit|wreck|crash|accident|\btoys?\b|model car|scale model|lego|drawing|sketch|tail ?gate|\bseats?\b|steering|speedometer|\bkey\b|rear view|\brear\b|\bheck\b/i
      : /logo|diagram|drawing|sketch|\bmap\b/i;
    const items = pages.map((p) => {
      const ii = (p.imageinfo && p.imageinfo[0]) || {};
      const md = ii.extmetadata || {};
      return {
        title: p.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, ''),
        src: ii.thumburl || ii.url,
        w: ii.width, h: ii.height, mime: ii.mime,
        page: ii.descriptionurl,
        artist: ((md.Artist && md.Artist.value) || '').replace(/<[^>]+>/g, '').trim().slice(0, 60),
        license: (md.LicenseShortName && md.LicenseShortName.value) || '',
      };
    }).filter((x) => x.src && /jpe?g|png|webp/.test(x.mime || '') && x.w >= 500 && (!must || x.w >= x.h * 1.15));
    let good = items.filter((x) => !bad.test(x.title));
    if (must) {
      const words = must.toLowerCase().split(/\s+/);
      const strict = good.filter((x) => words.every((w) => x.title.toLowerCase().includes(w)));
      if (strict.length) good = strict;
    }
    if (!good.length) good = items;
    return good.slice(0, 6).map(({ title, src, page, artist, license }) => ({ title, src, page, artist, license }));
  },
  /* Render helper: returns an <img> that will be filled in by hydrate() */
  tag(q, must, i = 0, cls = '', alt = '') {
    return `<span class="img-wrap ${cls}"><img data-q="${esc(q)}" data-must="${esc(must || '')}" data-i="${i}" alt="${esc(alt || q)}" loading="lazy" decoding="async"></span>`;
  },
  hydrate(root = document) {
    $$('img[data-q]:not([data-done])', root).forEach((img) => {
      img.dataset.done = '1';
      const wrap = img.parentElement;
      wrap.classList.add('loading');
      Img.get(img.dataset.q, img.dataset.must).then((list) => {
        const pick = list[+img.dataset.i] || list[0];
        if (!pick) return Img.fallback(img);
        img.onload = () => wrap.classList.remove('loading');
        img.onerror = () => Img.fallback(img);
        img.src = pick.src;
        img.title = `Photo: ${pick.artist || 'Wikimedia Commons'} — ${pick.license || 'CC'}`;
      });
    });
  },
  fallback(img) {
    const wrap = img.parentElement;
    wrap.classList.remove('loading');
    wrap.classList.add('noimg');
    img.removeAttribute('src');
    wrap.innerHTML = `<span class="ph">${icon('car', 42)}<small>${esc(img.alt)}</small></span>`;
  },
};

/* ---------------- Toasts (with Undo) ---------------- */
function toast(msg, { type = 'success', undo, action, timeout = 5000, actionLabel = 'Undo' } = {}) {
  if (action) { actionLabel = action.label; }
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast toast-' + type;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.innerHTML = `<span class="toast-ic">${icon(type === 'error' ? 'alert' : type === 'info' ? 'info' : 'check', 18)}</span>
    <span class="toast-msg">${msg}</span>
    ${undo || action ? `<button class="toast-btn">${esc(actionLabel)}</button>` : ''}
    <button class="toast-x" aria-label="Dismiss notification">${icon('x', 16)}</button>
    <span class="toast-bar" style="animation-duration:${timeout}ms"></span>`;
  box.appendChild(el);
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  const t = setTimeout(close, timeout);
  el.querySelector('.toast-x').onclick = () => { clearTimeout(t); close(); };
  if (action) el.querySelector('.toast-btn').onclick = () => { clearTimeout(t); close(); action.fn(); };
  else if (undo) el.querySelector('.toast-btn').onclick = () => { clearTimeout(t); undo(); close(); toast('Action undone', { type: 'info', timeout: 2500 }); };
  while (box.children.length > 4) box.firstChild.remove();
}

/* ---------------- Modal (focus-trapped, Esc to close) ---------------- */
const Modal = {
  stack: [],
  open({ title, body = '', footer = '', size = '', onOpen, onClose, labelledBy } = {}) {
    const lastFocus = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="m-title-${this.stack.length}">
        <div class="modal-head"><h2 id="m-title-${this.stack.length}">${title}</h2>
        <button class="icon-btn modal-close" aria-label="Close dialog (Esc)">${icon('x', 20)}</button></div>
        <div class="modal-body">${body}</div>
        ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
      </div>`;
    document.body.appendChild(wrap);
    document.body.classList.add('no-scroll');
    const m = { wrap, el: wrap.querySelector('.modal'), lastFocus, onClose };
    this.stack.push(m);
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) this.close(); });
    wrap.querySelector('.modal-close').onclick = () => this.close();
    wrap.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        const f = $$('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])', m.el).filter((x) => x.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    requestAnimationFrame(() => wrap.classList.add('show'));
    onOpen && onOpen(m.el);
    Img.hydrate(m.el);
    setTimeout(() => { const f = m.el.querySelector('[autofocus]') || m.el.querySelector('input, select, textarea, .modal-foot .btn-primary') || m.el.querySelector('.modal-close'); f && f.focus(); }, 60);
    return m.el;
  },
  close() {
    const m = this.stack.pop();
    if (!m) return;
    m.wrap.classList.remove('show');
    setTimeout(() => m.wrap.remove(), 180);
    if (!this.stack.length) document.body.classList.remove('no-scroll');
    m.onClose && m.onClose();
    m.lastFocus && m.lastFocus.focus && m.lastFocus.focus();
  },
  get isOpen() { return this.stack.length > 0; },
};

function confirmDialog({ title = 'Are you sure?', message = '', confirm = 'Confirm', danger = false } = {}) {
  return new Promise((resolve) => {
    let answered = false;
    const el = Modal.open({
      title, size: 'sm',
      body: `<p class="muted">${message}</p>`,
      footer: `<button class="btn btn-ghost" data-no>Cancel</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes>${esc(confirm)}</button>`,
      onClose: () => { if (!answered) resolve(false); },
    });
    el.querySelector('[data-yes]').onclick = () => { answered = true; Modal.close(); resolve(true); };
    el.querySelector('[data-no]').onclick = () => { answered = true; Modal.close(); resolve(false); };
  });
}

/* ---------------- Pagination ---------------- */
function paginate(items, page, per) {
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / per));
  const p = clamp(page, 1, pages);
  return { slice: items.slice((p - 1) * per, p * per), page: p, pages, total, from: total ? (p - 1) * per + 1 : 0, to: Math.min(p * per, total) };
}
function pagerHTML(pg, per, perOptions = [12, 24, 48]) {
  if (!pg.total) return '';
  const btn = (n, label = n, dis = false, cur = false) =>
    `<button class="pg-btn ${cur ? 'current' : ''}" data-page="${n}" ${dis ? 'disabled' : ''} ${cur ? 'aria-current="page"' : ''} aria-label="${typeof label === 'number' ? 'Page ' + label : label}">${typeof label === 'number' ? label : label}</button>`;
  let nums = [];
  const { page, pages } = pg;
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return `<nav class="pager" aria-label="Pagination">
    <span class="pg-info">Showing <b>${pg.from}–${pg.to}</b> of <b>${pg.total}</b></span>
    <div class="pg-btns">
      ${btn(page - 1, '‹ Prev', page === 1)}
      ${nums.map((n) => (n === '…' ? '<span class="pg-gap">…</span>' : btn(n, n, false, n === page))).join('')}
      ${btn(page + 1, 'Next ›', page === pages)}
    </div>
    <label class="pg-per">Per page
      <select data-per>${perOptions.map((o) => `<option ${o === per ? 'selected' : ''}>${o}</option>`).join('')}</select>
    </label>
  </nav>`;
}
function bindPager(root, onPage, onPer) {
  $$('[data-page]', root).forEach((b) => (b.onclick = () => { onPage(+b.dataset.page); window.scrollTo({ top: 0, behavior: settings().motion ? 'auto' : 'smooth' }); }));
  const s = $('[data-per]', root);
  if (s) s.onchange = () => onPer(+s.value);
}

/* ---------------- Stars ---------------- */
function stars(r, n) {
  const full = Math.round(r * 2) / 2;
  let s = '';
  for (let i = 1; i <= 5; i++) s += `<span class="star ${i <= full ? 'on' : i - 0.5 === full ? 'half' : ''}">★</span>`;
  return `<span class="stars" aria-label="Rated ${r} out of 5">${s}</span>${n != null ? `<span class="muted small"> ${r.toFixed(1)} (${n})</span>` : ''}`;
}

/* ---------------- Form validation helpers ---------------- */
const Valid = {
  name: (v) => (v.trim().length >= 3 ? '' : 'Please enter your full name (at least 3 letters).'),
  phone: (v) => (/^03\d{2}-?\d{7}$/.test(v.trim()) ? '' : 'Use Pakistani mobile format: 03XX-XXXXXXX'),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Email looks incomplete — example: ali@gmail.com'),
  required: (v) => (String(v).trim() ? '' : 'This field is required.'),
  address: (v) => (v.trim().length >= 10 ? '' : 'Please write a complete address (house, street, area).'),
};
function validateField(input) {
  const rules = (input.dataset.valid || '').split(' ').filter(Boolean);
  let msg = '';
  for (const r of rules) { msg = Valid[r] ? Valid[r](input.value) : ''; if (msg) break; }
  const field = input.closest('.field');
  const err = field && field.querySelector('.field-err');
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  if (field) field.classList.toggle('has-error', !!msg), field.classList.toggle('is-valid', !msg && !!input.value);
  if (err) err.textContent = msg;
  return !msg;
}
function liveValidate(root) {
  $$('[data-valid]', root).forEach((i) => {
    i.addEventListener('blur', () => { if (i.value.trim() || i.closest('.field')?.classList.contains('has-error')) validateField(i); }); // don't scold an empty field the user only passed through
    i.addEventListener('input', () => { if (i.closest('.field')?.classList.contains('has-error') || i.closest('.field')?.classList.contains('is-valid')) validateField(i); });
  });
}
function validateAll(root) {
  const inputs = $$('[data-valid]', root);
  const ok = inputs.map(validateField).every(Boolean);
  if (!ok) { const first = inputs.find((i) => i.getAttribute('aria-invalid') === 'true'); first && first.focus(); }
  return ok;
}
const field = (id, label, input, hint = '') =>
  `<div class="field"><label for="${id}">${label}</label>${input}${hint ? `<small class="hint">${hint}</small>` : ''}<small class="field-err" id="${id}-err" aria-live="polite"></small></div>`;

/* ---------------- Icons (inline SVG, Lucide-style) ---------------- */
const ICONS = {
  car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18 10l-2.7-3.6A2 2 0 0 0 13.7 6H8.3a2 2 0 0 0-1.6.8L4 10l-2.5 1.1C.7 11.3 0 12.1 0 13v3c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M9 17h6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
  cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2 2h3l2.7 12.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  compare: '<path d="M16 3h5v5M8 21H3v-5M21 3l-7 7M3 21l7-7"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  chevronL: '<path d="m15 18-6-6 6-6"/>',
  chevronD: '<path d="m6 9 6 6 6-6"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.8 3.8z"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/>',
  fuel: '<path d="M3 22V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v17M2 22h14M15 13h2a2 2 0 0 1 2 2v3a2 2 0 0 0 4 0V9.8a2 2 0 0 0-.6-1.4L19 5M7 8h4"/>',
  engine: '<path d="M7 7h8l2 3h3v7h-3l-2 2H9l-2-3H4v-6h3V7zM10 4h4M12 4v3"/>',
  disc: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  spring: '<path d="M6 3h12M6 21h12M7 6l10 2.5L7 11l10 2.5L7 16l10 2.5"/>',
  battery: '<rect x="2" y="7" width="18" height="12" rx="2"/><path d="M6 4v3M16 4v3M7 13h4M9 11v4M14 13h3"/>',
  bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  wheel: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
  fan: '<path d="M10.8 9.2C9 5 11 2 13.5 2 16 2 17 4 15 8M14.8 10.8C19 9 22 11 22 13.5S20 17 16 15M13.2 14.8C15 19 13 22 10.5 22 8 22 7 20 9 16M9.2 13.2C5 15 2 13 2 10.5S4 7 8 9"/><circle cx="12" cy="12" r="1.5"/>',
  seat: '<path d="M7 3h6a2 2 0 0 1 2 2v8H7V5a2 2 0 0 1 2-2zM5 13h12l1 4H6zM8 17v4M16 17v4"/>',
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  sparkle: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  map: '<path d="M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4zM8 2v16M16 6v16"/>',
  badge: '<circle cx="12" cy="8" r="6"/><path d="M15.5 13 17 22l-5-3-5 3 1.5-9"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  garage: '<path d="M3 21V9l9-6 9 6v12"/><path d="M7 21v-8h10v8M7 17h10"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  truck: '<path d="M10 17h4V5H2v12h3M14 8h4l4 4v5h-3"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="17.5" r="2.5"/>',
  home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M9.9 4.2A10 10 0 0 1 12 4c6.4 0 10 8 10 8a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.6 8 10 8a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2M2 2l20 20"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
  quiz: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
};
const icon = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ICONS.info}</svg>`;

/* ---------------- Misc helpers ---------------- */
function timeAgo(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  return Math.floor(s / 86400) + ' d ago';
}
const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
function downloadFile(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function copyText(t) {
  if (navigator.clipboard) return navigator.clipboard.writeText(t).then(() => true).catch(() => false);
  return Promise.resolve(false);
}

/* ---------------- Brand logo (one design used everywhere: header, menu, footer, login) ---------------- */
function brandLogo() {
  return `<span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 40 40" width="100%" height="100%">
    <defs><linearGradient id="avG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f2937"/><stop offset="1" stop-color="#0b1220"/></linearGradient>
    <linearGradient id="avB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#60a5fa"/><stop offset="1" stop-color="#2563eb"/></linearGradient></defs>
    <rect width="40" height="40" rx="11" fill="url(#avG)"/>
    <path d="M11 29.5 19 10.5h2l8 19" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M14.6 23.2h10.8" stroke="url(#avB)" stroke-width="3.4" stroke-linecap="round"/>
  </svg></span><span class="brand-word">Auto<b>Verse</b></span>`;
}
