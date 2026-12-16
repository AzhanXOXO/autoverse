/* =========================================================
   AutoVerse — user state: cart, wishlist, compare, garage,
   orders, bookings, recently viewed + shared UI components.
   Everything is saved in the browser (localStorage).
   ========================================================= */

const Cart = {
  items() { return Store.get('cart', []); },
  count() { return this.items().reduce((s, i) => s + i.qty, 0); },
  add(id, qty = 1) {
    const p = DB.part(id);
    if (!p) return;
    const items = this.items();
    const ex = items.find((i) => i.id === id);
    const newQty = (ex ? ex.qty : 0) + qty;
    if (newQty > p.stock) { toast(`Only ${p.stock} in stock — you already have ${ex ? ex.qty : 0} in your cart.`, { type: 'error' }); return; }
    if (ex) ex.qty = newQty; else items.push({ id, qty });
    Store.set('cart', items);
    const g = Garage.active();
    const fit = g ? fitStatus(p, g) : 'unknown';
    toast(`<b>${esc(p.name)}</b> added to cart` + (fit === 'no' ? ` — <u>may not fit your ${esc(g.model)}</u>` : ''), {
      type: fit === 'no' ? 'info' : 'success',
      undo: () => { const it = this.items(); const e2 = it.find((i) => i.id === id); if (!e2) return; e2.qty -= qty; Store.set('cart', it.filter((i) => i.qty > 0)); Bus.emit('rerender'); },
    });
  },
  setQty(id, qty) {
    const p = DB.part(id);
    const items = this.items();
    const it = items.find((i) => i.id === id);
    if (!it) return;
    it.qty = clamp(qty, 1, p ? p.stock : 99);
    Store.set('cart', items);
  },
  remove(id) {
    const before = this.items();
    const idx = before.findIndex((i) => i.id === id);
    if (idx < 0) return;
    const removed = before[idx];
    Store.set('cart', before.filter((i) => i.id !== id));
    const p = DB.part(id);
    toast(`Removed <b>${esc(p ? p.name : 'item')}</b> from cart`, {
      type: 'info',
      undo: () => { const it = this.items(); it.splice(idx, 0, removed); Store.set('cart', it); Bus.emit('rerender'); },
    });
  },
  clear() { Store.set('cart', []); },
  lines() { return this.items().map((i) => ({ ...i, part: DB.part(i.id) })).filter((l) => l.part); },
  totals(promo) {
    const sub = this.lines().reduce((s, l) => s + l.part.pkr * l.qty, 0);
    const discount = promo && PROMOS[promo] ? Math.round(sub * PROMOS[promo].pct / 100) : 0;
    const delivery = sub === 0 || sub - discount >= 20000 ? 0 : 450;
    return { sub, discount, delivery, total: sub - discount + delivery };
  },
};
/* Promo codes: two built-in codes + codes the dealer creates in the
   dealer panel (Promotions). Paused or expired codes are not valid. */
const BASE_PROMOS = { AUTO10: { pct: 10, label: '10% off everything' }, HCI2026: { pct: 15, label: '15% student discount' } };
const Promos = {
  all() {
    const custom = Store.get('promos', null);
    if (custom) return custom;
    return Object.entries(BASE_PROMOS).map(([code, v]) => ({ code, ...v, active: true, expires: '', created: 0 }));
  },
  save(l) { Store.set('promos', l); },
  valid(p) { return p && p.active && (!p.expires || new Date(p.expires + 'T23:59:59') >= new Date()); },
  find(code) { const p = this.all().find((x) => x.code === String(code || '').toUpperCase()); return this.valid(p) ? p : null; },
};
const PROMOS = new Proxy({}, { get: (_, code) => (typeof code === 'string' ? Promos.find(code) || undefined : undefined) });

const Wish = {
  get() { return Store.get('wish', { cars: [], parts: [] }); },
  has(type, id) { return this.get()[type].includes(id); },
  count() { const w = this.get(); return w.cars.length + w.parts.length; },
  toggle(type, id) {
    const w = this.get();
    const on = w[type].includes(id);
    w[type] = on ? w[type].filter((x) => x !== id) : [...w[type], id];
    Store.set('wish', w);
    const name = type === 'cars' ? carName(DB.car(id)) : DB.part(id)?.name;
    toast(on ? `Removed <b>${esc(name)}</b> from wishlist` : `Saved <b>${esc(name)}</b> to your wishlist ❤`, {
      type: on ? 'info' : 'success',
      undo: () => { const w2 = this.get(); w2[type] = on ? [...w2[type], id] : w2[type].filter((x) => x !== id); Store.set('wish', w2); Bus.emit('rerender'); },
    });
    return !on;
  },
};

const Compare = {
  MAX: 3,
  get() { return Store.get('compare', []).filter((id) => DB.car(id)); },
  has(id) { return this.get().includes(id); },
  toggle(id) {
    let c = this.get();
    if (c.includes(id)) { Store.set('compare', c.filter((x) => x !== id)); return false; }
    if (c.length >= this.MAX) {
      toast(`You can compare up to ${this.MAX} cars. Remove one first.`, { type: 'error', action: { label: 'Open compare', fn: () => Router.go('/compare') } });
      return false;
    }
    Store.set('compare', [...c, id]);
    return true;
  },
  clear() { const old = this.get(); Store.set('compare', []); toast('Compare list cleared', { type: 'info', undo: () => { Store.set('compare', old); Bus.emit('rerender'); } }); },
};

const Garage = {
  list() { return Store.get('garage', []); },
  active() { const id = Store.get('garageActive'); const l = this.list(); return l.find((g) => g.id === id) || l[0] || null; },
  setActive(id) { Store.set('garageActive', id); },
  add(car) {
    const g = { id: uid('G'), ...car, added: Date.now() };
    Store.set('garage', [...this.list(), g]);
    this.setActive(g.id);
    return g;
  },
  update(id, patch) { Store.set('garage', this.list().map((g) => (g.id === id ? { ...g, ...patch } : g))); },
  remove(id) {
    const before = this.list();
    Store.set('garage', before.filter((g) => g.id !== id));
    const g = before.find((x) => x.id === id);
    toast(`Removed <b>${esc(g.make + ' ' + g.model)}</b> from My Garage`, { type: 'info', undo: () => { Store.set('garage', before); Bus.emit('rerender'); } });
  },
};

const Recent = {
  get() { return Store.get('recent', []).filter((id) => DB.car(id)); },
  push(id) { Store.set('recent', [id, ...this.get().filter((x) => x !== id)].slice(0, 8)); },
};

/* Orders progress automatically with time (simulated courier) */
const ORDER_STEPS = ['Placed', 'Packed', 'Shipped', 'Out for delivery', 'Delivered'];
const Orders = {
  list() { return Store.get('orders', []); },
  save(l) { Store.set('orders', l); },
  stage(o) {
    if (o.status === 'Cancelled') return -1;
    if (o.manualStage != null) return o.manualStage;
    const mins = (Date.now() - o.created) / 60000;
    return mins < 1 ? 0 : mins < 3 ? 1 : mins < 10 ? 2 : mins < 30 ? 3 : 4;
  },
};
const Bookings = {
  list() { return Store.get('bookings', []); },
  save(l) { Store.set('bookings', l); },
};

/* ---------------- Fitment logic ----------------
   'yes' = fits the selected car, 'no' = does not fit,
   'uni' = universal item, 'unknown' = no car selected */
function parseFit(f) {
  const [key, yrs] = f.split(':');
  const [from, to] = (yrs || '0-9999').split('-').map(Number);
  return { key, from, to };
}
function fitStatus(part, car) {
  if (part.fits.includes('*')) return 'uni';
  if (!car) return 'unknown';
  const k = modelKey(car.make, car.model);
  return part.fits.map(parseFit).some((f) => f.key === k && +car.year >= f.from && +car.year <= f.to) ? 'yes' : 'no';
}
function fitTag(part, car) {
  const s = fitStatus(part, car);
  if (s === 'uni') return `<span class="fit-tag fit-uni">${icon('check', 13)} Universal</span>`;
  if (s === 'yes') return `<span class="fit-tag fit-yes">${icon('check', 13)} Fits your ${esc(car.model)}</span>`;
  if (s === 'no') return `<span class="fit-tag fit-no">${icon('x', 13)} Doesn't fit ${esc(car.model)}</span>`;
  return `<span class="fit-tag fit-unknown">${icon('info', 13)} Check fitment</span>`;
}
function fitsList(part) {
  if (part.fits.includes('*')) return ['All cars (universal)'];
  return part.fits.map(parseFit).map((f) => {
    const c = DB.cars.find((x) => x.key === f.key);
    const name = c ? c.make + ' ' + c.model : f.key.replace('-', ' ').replace(/\b\w/g, (m) => m.toUpperCase());
    return `${name} (${f.from}–${f.to === 9999 ? 'now' : f.to})`;
  });
}

/* ---------------- Shared helpers ---------------- */
const carName = (c) => (c ? `${c.year} ${c.make} ${c.model}` : '');
const showroomOf = (c) => SHOWROOMS.find((s) => s.id === c.showroom) || SHOWROOMS[0];
const kmText = (c) => (c.cond === 'New' ? '0 km' : num(c.km) + ' km');
const avgText = (c) => (c.fuel === 'Electric' ? `${c.range} km range` : `${c.kmpl} km/l`);
const engineText = (c) => (c.fuel === 'Electric' ? 'Electric motor' : (c.cc / 1000).toFixed(1) + 'L');
const stockText = (n) => (n <= 0 ? '<span class="stock-out">Out of stock</span>' : n <= 5 ? `<span class="stock-low">Only ${n} left</span>` : '<span class="stock-ok">In stock</span>');

function carCard(c) {
  const fav = Wish.has('cars', c.id);
  const cmp = Compare.has(c.id);
  const mp = marketPrice(c.price);
  return `<article class="car-card">
    <a class="media" href="#/car/${c.id}" aria-label="${esc(carName(c))} — view details">
      ${Img.tag(c.img, c.must, 0, '', carName(c))}
      <span class="badges">
        <span class="badge ${c.cond === 'New' ? 'badge-new' : 'badge-used'}">${c.cond}</span>
        ${c.region === 'gcc' ? '<span class="badge badge-dark">GCC Specs</span>' : ''}
        ${c.fuel === 'Hybrid' || c.fuel === 'Electric' ? `<span class="badge badge-new">${c.fuel === 'Electric' ? '⚡ EV' : 'Hybrid'}</span>` : ''}
        ${c.featured ? '<span class="badge badge-gold">★ Featured</span>' : ''}
      </span>
    </a>
    <button class="icon-btn fav" data-fav-car="${c.id}" aria-pressed="${fav}" aria-label="${fav ? 'Remove from' : 'Save to'} wishlist">${icon('heart', 18)}</button>
    <div class="body">
      <h3><a href="#/car/${c.id}">${c.year} ${esc(c.make)} ${esc(c.model)}</a></h3>
      <div class="variant">${esc(c.variant)}</div>
      <div class="specs-line">
        <span>${icon('gauge', 14)} ${kmText(c)}</span>
        <span>${icon('fuel', 14)} ${c.fuel}</span>
        <span>${icon('engine', 14)} ${engineText(c)}</span>
        <span>${icon('pin', 14)} ${showroomOf(c).city}</span>
      </div>
      <div><div class="price">${money(c.pkr, { short: true })}</div>
        <div class="price-sub">${mp ? `${REGIONS[c.region].flag} ${mp} market price` : `${REGIONS[c.region].flag} ${esc(c.spec)}`}</div></div>
      <div class="foot">
        <label class="compare-check"><input type="checkbox" data-cmp="${c.id}" ${cmp ? 'checked' : ''}> Compare</label>
        <a class="btn btn-outline btn-sm" href="#/car/${c.id}">View details ${icon('chevron', 15)}</a>
      </div>
    </div>
  </article>`;
}

function partCard(p) {
  const g = Garage.active();
  const fav = Wish.has('parts', p.id);
  return `<article class="car-card part-card">
    <a class="media" href="#/part/${p.id}" aria-label="${esc(p.name)} — view details">
      ${Img.tag(p.img, '', 0, '', p.name)}
      <span class="badges"><span class="badge ${p.type === 'Genuine' ? 'badge-dark' : p.type === 'OEM' ? 'badge-used' : ''}">${p.type}</span></span>
    </a>
    <button class="icon-btn fav" data-fav-part="${p.id}" aria-pressed="${fav}" aria-label="${fav ? 'Remove from' : 'Save to'} wishlist">${icon('heart', 18)}</button>
    <div class="body">
      ${fitTag(p, g)}
      <h3><a href="#/part/${p.id}">${esc(p.name)}</a></h3>
      <div class="pn">${esc(p.brand)} · #${esc(p.partNo)}</div>
      <div>${stars(p.rating, p.reviews)}</div>
      <div class="foot">
        <div><div class="price">${money(p.pkr)}</div>${stockText(p.stock)}</div>
        <button class="btn btn-primary btn-sm" data-add="${p.id}" ${p.stock <= 0 ? 'disabled' : ''} aria-label="Add ${esc(p.name)} to cart">${icon('cart', 16)} Add</button>
      </div>
    </div>
  </article>`;
}

/* Wire up hearts / compare boxes / add-to-cart buttons inside any rendered area */
function bindCardActions(root) {
  $$('[data-fav-car]', root).forEach((b) => (b.onclick = (e) => { e.preventDefault(); const on = Wish.toggle('cars', b.dataset.favCar); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', (on ? 'Remove from' : 'Save to') + ' wishlist'); }));
  $$('[data-fav-part]', root).forEach((b) => (b.onclick = (e) => { e.preventDefault(); const on = Wish.toggle('parts', b.dataset.favPart); b.setAttribute('aria-pressed', on); }));
  $$('[data-cmp]', root).forEach((cb) => (cb.onchange = () => { const ok = Compare.toggle(cb.dataset.cmp); if (cb.checked && !ok) cb.checked = false; }));
  $$('[data-add]', root).forEach((b) => (b.onclick = (e) => { e.preventDefault(); Cart.add(b.dataset.add, 1); }));
}

function emptyState(ic, title, text, actionHTML = '') {
  return `<div class="empty"><div class="e-ic">${icon(ic, 32)}</div><h3>${title}</h3><p>${text}</p>${actionHTML}</div>`;
}
function breadcrumbs(items) {
  return `<nav class="breadcrumbs" aria-label="Breadcrumb">${items.map((it, i) => (i === items.length - 1 ? `<span aria-current="page">${esc(it[0])}</span>` : `<a href="${it[1]}">${esc(it[0])}</a>${icon('chevron', 14)}`)).join('')}</nav>`;
}
