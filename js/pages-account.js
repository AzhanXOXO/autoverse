/* =========================================================
   AutoVerse — Wishlist, My Garage, Orders, Bookings, Settings
   ========================================================= */

/* ---------------- WISHLIST ---------------- */
Pages.wishlist = (p, q) => {
  const w = Wish.get();
  const tab = q.tab === 'parts' ? 'parts' : 'cars';
  const cars = w.cars.map((id) => DB.car(id)).filter(Boolean);
  const parts = w.parts.map((id) => DB.part(id)).filter(Boolean);
  const main = render(`<div class="container">
    ${breadcrumbs([['Home', '#/'], ['Wishlist']])}
    <div class="page-head"><h1>Wishlist</h1><p class="muted" style="margin:0">Cars and parts you saved for later.</p></div>
    <div class="tabs" role="tablist">
      <a role="tab" href="#/wishlist" aria-selected="${tab === 'cars'}">${icon('car', 17)} Cars <span class="n">${cars.length}</span></a>
      <a role="tab" href="#/wishlist?tab=parts" aria-selected="${tab === 'parts'}">${icon('box', 17)} Parts <span class="n">${parts.length}</span></a>
    </div>
    ${tab === 'cars'
      ? (cars.length ? `<div class="row" style="margin-bottom:14px"><button class="btn btn-outline btn-sm" id="cmpAll" ${cars.length < 2 ? 'disabled' : ''}>${icon('compare', 16)} Compare ${Math.min(3, cars.length)} saved cars</button></div><div class="grid grid-4">${cars.map(carCard).join('')}</div>` : emptyState('heart', 'No saved cars yet', 'Tap the ♡ on any car to save it here.', '<a class="btn btn-primary" href="#/cars">Browse cars</a>'))
      : (parts.length ? `<div class="row" style="margin-bottom:14px"><button class="btn btn-primary btn-sm" id="allToCart">${icon('cart', 16)} Move all to cart</button></div><div class="grid grid-4">${parts.map(partCard).join('')}</div>` : emptyState('heart', 'No saved parts yet', 'Tap the ♡ on any part to save it here.', '<a class="btn btn-primary" href="#/parts">Browse parts</a>'))}
  </div>`, 'Wishlist');
  const ca = $('#cmpAll', main);
  if (ca) ca.onclick = () => { Store.set('compare', cars.slice(0, 3).map((c) => c.id)); Router.go('/compare'); };
  const at = $('#allToCart', main);
  if (at) at.onclick = () => {
    const before = Cart.items(), wBefore = Wish.get();
    const items = Cart.items();
    parts.filter((x) => x.stock > 0).forEach((x) => { const e = items.find((i) => i.id === x.id); if (e) e.qty = Math.min(e.qty + 1, x.stock); else items.push({ id: x.id, qty: 1 }); });
    Store.set('cart', items);
    Store.set('wish', { ...wBefore, parts: [] });
    Pages.wishlist(p, q);
    toast(`${parts.length} part${parts.length > 1 ? 's' : ''} moved to cart`, { undo: () => { Store.set('cart', before); Store.set('wish', wBefore); Pages.wishlist(p, q); } });
  };
  // un-hearting on this page should remove the card right away
  $$('[data-fav-car],[data-fav-part]', main).forEach((b) => b.addEventListener('click', () => setTimeout(() => Pages.wishlist(p, q), 0)));
};

/* ---------------- MY GARAGE ---------------- */
const SERVICE_ITEMS = [
  { id: 'oil', name: 'Engine oil & oil filter', every: 5000, cat: 'engine', icon: 'engine' },
  { id: 'air', name: 'Air filter', every: 15000, cat: 'filters', icon: 'filter' },
  { id: 'cabin', name: 'Cabin AC filter', every: 15000, cat: 'filters', icon: 'fan' },
  { id: 'rotate', name: 'Tyre rotation & alignment', every: 10000, cat: 'tyres', icon: 'wheel' },
  { id: 'brakes', name: 'Brake pads check', every: 30000, cat: 'brakes', icon: 'disc' },
  { id: 'plugs', name: 'Spark plugs', every: 40000, cat: 'engine', icon: 'sparkle' },
  { id: 'coolant', name: 'Coolant flush', every: 40000, cat: 'cooling', icon: 'fan' },
];
function serviceState(g, it) {
  const last = (g.service || {})[it.id] ?? Math.floor((g.km || 0) / it.every) * it.every;
  const used = (g.km || 0) - last;
  const left = it.every - used;
  return { last, used, left, pct: clamp((used / it.every) * 100, 0, 100), status: left <= 0 ? 'overdue' : left <= it.every * 0.15 ? 'soon' : 'ok' };
}
Pages.garage = () => {
  const list = Garage.list();
  const act = Garage.active();
  const main = render(`<div class="container">
    ${breadcrumbs([['Home', '#/'], ['My Garage']])}
    <div class="page-head row between"><div><h1>My Garage</h1><p class="muted" style="margin:0">Save your cars to get matching parts and maintenance reminders.</p></div>
      <button class="btn btn-primary" id="addCar">${icon('plus', 18)} Add a car</button></div>
    ${!list.length ? emptyState('garage', 'Your garage is empty', 'Add your car once — then every spare part shows whether it fits, and we remind you when service is due.', '<button class="btn btn-primary" id="addCar2">Add my first car</button>') : `
    <div class="grid grid-3" role="radiogroup" aria-label="Choose the active car">
      ${list.map((g) => {
        const due = SERVICE_ITEMS.map((it) => serviceState(g, it)).filter((s) => s.status !== 'ok').length;
        return `<div class="card ${g.id === act.id ? '' : ''}" style="overflow:hidden;${g.id === act.id ? 'border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)' : ''}">
          <div style="aspect-ratio:16/8">${Img.tag(g.make + ' ' + g.model, g.model.toLowerCase().split(' ')[0], 0, '', g.make + ' ' + g.model)}</div>
          <div class="card-pad" style="padding:16px">
            <div class="row between"><b>${esc(g.nick || g.year + ' ' + g.make + ' ' + g.model)}</b>${g.id === act.id ? '<span class="badge badge-dark">Active</span>' : ''}</div>
            <div class="small muted">${esc(g.year + ' ' + g.make + ' ' + g.model)} · ${num(g.km || 0)} km</div>
            <div class="small" style="margin-top:6px">${due ? `<span class="badge badge-warn">${due} service item${due > 1 ? 's' : ''} due</span>` : '<span class="badge badge-new">All service up to date</span>'}</div>
            <div class="row" style="margin-top:12px;gap:6px">
              ${g.id !== act.id ? `<button class="btn btn-outline btn-sm" data-act="${g.id}" role="radio" aria-checked="false">Set active</button>` : '<span role="radio" aria-checked="true" class="sr-only">Active car</span>'}
              <a class="btn btn-ghost btn-sm" href="#/parts?fit=1" data-shop="${g.id}">${icon('box', 15)} Parts</a>
              <button class="btn btn-ghost btn-sm" data-edit="${g.id}" aria-label="Edit ${esc(g.make + ' ' + g.model)}">${icon('edit', 15)}</button>
              <button class="btn btn-ghost btn-sm" data-del="${g.id}" aria-label="Remove ${esc(g.make + ' ' + g.model)}">${icon('trash', 15)}</button>
            </div>
          </div></div>`;
      }).join('')}
    </div>
    <section class="section">
      <div class="section-head"><div><h2>Maintenance tracker — ${esc(act.nick || act.year + ' ' + act.make + ' ' + act.model)}</h2><p>Based on the odometer reading. Update it every few weeks.</p></div>
        <form class="row" id="kmForm" novalidate><label for="kmIn" class="small" style="font-weight:600">Odometer (km)</label><input id="kmIn" type="number" min="0" step="100" value="${act.km || 0}" style="width:150px"><button class="btn btn-outline" type="submit">Update</button><button class="btn btn-ghost" type="button" id="notify">${icon('bell', 16)} Remind me</button></form></div>
      <div class="grid grid-2">
        ${SERVICE_ITEMS.map((it) => { const s = serviceState(act, it); return `<div class="card card-pad" style="padding:16px">
          <div class="row"><span class="ci" style="width:40px;height:40px;border-radius:10px;background:var(--surface-2);display:grid;place-items:center">${icon(it.icon, 20)}</span>
            <div class="grow"><b>${it.name}</b><div class="small muted">Every ${num(it.every)} km · last at ${num(s.last)} km</div></div>
            <span class="badge ${s.status === 'overdue' ? 'badge-danger' : s.status === 'soon' ? 'badge-warn' : 'badge-new'}">${s.status === 'overdue' ? 'Overdue ' + num(-s.left) + ' km' : s.status === 'soon' ? 'Due in ' + num(s.left) + ' km' : num(s.left) + ' km left'}</span></div>
          <div class="bar" style="margin:12px 0"><i style="width:${s.pct}%;background:${s.status === 'overdue' ? 'var(--danger)' : s.status === 'soon' ? 'var(--warn)' : 'var(--success)'}"></i></div>
          <div class="row" style="gap:6px"><button class="btn btn-outline btn-sm" data-done="${it.id}">${icon('check', 15)} Mark as done</button><a class="btn btn-ghost btn-sm" href="#/parts?fit=1&cat=${it.cat}">Shop ${it.cat === 'engine' ? 'engine parts' : PART_CATEGORIES.find((c) => c.id === it.cat).name.toLowerCase()}</a></div>
        </div>`; }).join('')}
      </div>
    </section>`}
  </div>`, 'My Garage');

  const openAdd = (edit) => {
    const g = edit ? Garage.list().find((x) => x.id === edit) : null;
    const el = Modal.open({
      title: g ? 'Edit car' : 'Add a car to My Garage',
      body: `<form id="gForm" novalidate><div class="form-grid">${fitSelectsHTML('g', g || {})}
        ${field('gKm', 'Current mileage (km)', `<input id="gKm" type="number" min="0" step="100" value="${g ? g.km : ''}" placeholder="e.g. 42000">`, 'Used for service reminders')}
        <div class="full">${field('gNick', 'Nickname (optional)', `<input id="gNick" maxlength="30" value="${esc(g ? g.nick : '')}" placeholder="e.g. Abbu ki Corolla">`)}</div></div></form>`,
      footer: `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-save ${g ? '' : 'disabled'}>${g ? 'Save changes' : 'Add car'}</button>`,
    });
    // style selects inside modal like normal form fields
    $$('#gForm > .form-grid > div:not(.field):not(.full)', el).forEach((d) => d.classList.add('field'));
    bindFitSelects(el, 'g', (sel) => ($('[data-save]', el).disabled = !sel));
    $('[data-cancel]', el).onclick = () => Modal.close();
    $('[data-save]', el).onclick = () => {
      const data = { make: $('#gMake', el).value, model: $('#gModel', el).value, year: +$('#gYear', el).value, km: Math.max(0, +$('#gKm', el).value || 0), nick: $('#gNick', el).value.trim() };
      if (!data.make || !data.model || !data.year) return toast('Please choose make, model and year.', { type: 'error' });
      if (g) Garage.update(g.id, data); else Garage.add(data);
      Modal.close(); Pages.garage();
      toast(g ? 'Car updated' : `<b>${esc(data.year + ' ' + data.make + ' ' + data.model)}</b> added — parts now show if they fit`, g ? {} : { action: { label: 'Shop parts', fn: () => Router.go('/parts?fit=1') } });
    };
  };
  [$('#addCar', main), $('#addCar2', main)].forEach((b) => b && (b.onclick = () => openAdd()));
  $$('[data-act]', main).forEach((b) => (b.onclick = () => { Garage.setActive(b.dataset.act); Pages.garage(); toast('Active car changed — parts will be checked against it'); }));
  $$('[data-shop]', main).forEach((b) => b.addEventListener('click', () => Garage.setActive(b.dataset.shop)));
  $$('[data-edit]', main).forEach((b) => (b.onclick = () => openAdd(b.dataset.edit)));
  $$('[data-del]', main).forEach((b) => (b.onclick = async () => {
    const g = Garage.list().find((x) => x.id === b.dataset.del);
    if (await confirmDialog({ title: 'Remove this car?', message: `${esc(g.year + ' ' + g.make + ' ' + g.model)} and its service history will be removed from My Garage.`, confirm: 'Remove', danger: true })) { Garage.remove(g.id); Pages.garage(); }
  }));
  const kf = $('#kmForm', main);
  if (kf) {
    kf.onsubmit = (e) => {
      e.preventDefault();
      const v = +$('#kmIn', main).value;
      if (v < (act.km || 0)) return toast(`The odometer can’t go backwards — last reading was ${num(act.km)} km.`, { type: 'error' });
      Garage.update(act.id, { km: v }); Pages.garage(); toast('Odometer updated to ' + num(v) + ' km');
    };
    $$('[data-done]', main).forEach((b) => (b.onclick = () => {
      const before = { ...(act.service || {}) };
      Garage.update(act.id, { service: { ...before, [b.dataset.done]: act.km || 0 } });
      Pages.garage();
      toast(`${SERVICE_ITEMS.find((i) => i.id === b.dataset.done).name} marked as done at ${num(act.km || 0)} km`, { undo: () => { Garage.update(act.id, { service: before }); Pages.garage(); } });
    }));
    $('#notify', main).onclick = async () => {
      const due = SERVICE_ITEMS.filter((it) => serviceState(act, it).status !== 'ok').map((it) => it.name);
      const msg = due.length ? `Due soon: ${due.join(', ')}` : 'All service items are up to date 👍';
      if ('Notification' in window) {
        const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
        if (perm === 'granted') { new Notification('AutoVerse — ' + (act.nick || act.make + ' ' + act.model), { body: msg }); return toast('Reminder sent to your notifications'); }
      }
      toast(msg, { type: 'info', timeout: 7000 });
    };
  }
};

/* ---------------- ORDERS ---------------- */
Pages.orders = () => {
  const list = Orders.list();
  const main = render(`<div class="container">
    ${breadcrumbs([['Home', '#/'], ['My orders']])}
    <div class="page-head"><h1>My orders</h1><p class="muted" style="margin:0">Track deliveries in real time. Orders can be cancelled until they ship.</p></div>
    ${!list.length ? emptyState('truck', 'No orders yet', 'When you buy spare parts, you can track them here.', '<a class="btn btn-primary" href="#/parts">Shop spare parts</a>') :
      list.map((o) => {
        const stage = Orders.stage(o);
        const cancelled = stage < 0;
        return `<article class="card card-pad" style="margin-bottom:16px">
          <div class="row between"><div><b>Order ${o.id}</b><div class="small muted">Placed ${timeAgo(o.created)} · ${o.items.reduce((s, i) => s + i.qty, 0)} items · ${money(o.totals.total)}</div></div>
            <span class="badge ${cancelled ? 'badge-danger' : stage === 4 ? 'badge-new' : 'badge-used'}">${cancelled ? 'Cancelled' : ORDER_STEPS[stage]}</span></div>
          <div class="timeline ${cancelled ? 'cancelled' : ''}" aria-label="Order progress">${(cancelled ? ['Placed', 'Cancelled'] : ORDER_STEPS).map((s, i) => `<div class="t ${cancelled || i <= stage ? 'done' : ''}"><i></i>${s}</div>`).join('')}</div>
          <details style="margin-top:10px"><summary class="link-btn small" style="list-style:none">Show items & address</summary>
            <table class="spec-table" style="margin-top:8px">${o.items.map((i) => `<tr><td>${i.qty} × <a href="#/part/${i.id}">${esc(i.name)}</a></td><td style="text-align:right">${money(i.price * i.qty)}</td></tr>`).join('')}
            <tr><th>Delivery to</th><td>${esc(o.ship.name)}, ${esc(o.ship.address)}, ${esc(o.ship.city)} · ${esc(o.ship.phone)}</td></tr></table></details>
          <div class="row" style="margin-top:12px;gap:8px">
            ${!cancelled && stage < 2 ? `<button class="btn btn-outline btn-sm" data-cancel="${o.id}" style="color:var(--danger)">Cancel order</button>` : ''}
            <button class="btn btn-ghost btn-sm" data-reorder="${o.id}">${icon('refresh', 15)} Buy again</button>
            <button class="btn btn-ghost btn-sm" data-invoice="${o.id}">${icon('download', 15)} Invoice</button>
          </div></article>`;
      }).join('')}
  </div>`, 'My orders');
  $$('[data-cancel]', main).forEach((b) => (b.onclick = async () => {
    if (!(await confirmDialog({ title: 'Cancel this order?', message: `Order ${b.dataset.cancel} will be cancelled and you will not be charged. This cannot be undone.`, confirm: 'Yes, cancel order', danger: true }))) return;
    const l = Orders.list(); const o = l.find((x) => x.id === b.dataset.cancel); o.status = 'Cancelled';
    o.items.forEach((i) => { const p = DB.part(i.id); if (p) p.stock += i.qty; }); DB.saveParts();
    Orders.save(l); Pages.orders(); toast('Order cancelled');
  }));
  $$('[data-reorder]', main).forEach((b) => (b.onclick = () => { const o = list.find((x) => x.id === b.dataset.reorder); o.items.forEach((i) => DB.part(i.id) && Cart.add(i.id, i.qty)); Router.go('/cart'); }));
  $$('[data-invoice]', main).forEach((b) => (b.onclick = () => {
    const o = list.find((x) => x.id === b.dataset.invoice);
    const txt = `AUTOVERSE — INVOICE\nOrder: ${o.id}\nDate: ${new Date(o.created).toLocaleString('en-GB')}\nCustomer: ${o.ship.name} (${o.ship.phone})\nAddress: ${o.ship.address}, ${o.ship.city}\n\n` +
      o.items.map((i) => `${i.qty} x ${i.name}  —  Rs ${num(i.price * i.qty)}`).join('\n') +
      `\n\nSubtotal: Rs ${num(o.totals.sub)}\nDiscount: Rs ${num(o.totals.discount)}\nDelivery: Rs ${num(o.totals.delivery)}\nTOTAL: Rs ${num(o.totals.total)}\n\nThank you for shopping with AutoVerse!`;
    downloadFile(`AutoVerse-invoice-${o.id}.txt`, txt); toast('Invoice downloaded');
  }));
};

/* ---------------- BOOKINGS ---------------- */
Pages.bookings = () => {
  const list = Bookings.list();
  const now = Date.now();
  const upcoming = list.filter((b) => b.status !== 'Cancelled' && new Date(b.date + 'T' + b.time) >= now);
  const past = list.filter((b) => !upcoming.includes(b));
  const row = (b) => {
    const c = DB.car(b.carId); const s = SHOWROOMS.find((x) => x.id === b.showroom);
    if (!c) return '';
    return `<article class="card" style="display:grid;grid-template-columns:180px 1fr;overflow:hidden;margin-bottom:14px">
      <a href="#/car/${c.id}">${Img.tag(c.img, c.must, 0, '', carName(c))}</a>
      <div class="card-pad" style="padding:16px"><div class="row between"><b>${esc(carName(c))}</b><span class="badge ${b.status === 'Cancelled' ? 'badge-danger' : b.status === 'Completed' ? '' : 'badge-new'}">${b.status}</span></div>
        <div class="small muted">${esc(c.variant)}</div>
        <div class="row small" style="margin-top:8px;gap:14px"><span>${icon('calendar', 15)} ${fmtDate(b.date)}</span><span>${icon('clock', 15)} ${b.time}</span><span>${icon('pin', 15)} ${esc(s.name)}</span></div>
        <div class="small muted" style="margin-top:4px">Code ${b.id} · ${esc(b.name)} · ${esc(b.phone)}</div>
        ${upcoming.includes(b) ? `<div class="row" style="margin-top:10px;gap:8px"><button class="btn btn-outline btn-sm" data-resched="${b.id}">${icon('calendar', 15)} Reschedule</button><button class="btn btn-ghost btn-sm" data-cancelb="${b.id}" style="color:var(--danger)">Cancel</button></div>` : `<div style="margin-top:10px"><button class="btn btn-ghost btn-sm" data-again="${c.id}">Book again</button></div>`}
      </div></article>`;
  };
  const main = render(`<div class="container" style="max-width:900px">
    ${breadcrumbs([['Home', '#/'], ['My bookings']])}
    <div class="page-head"><h1>My test drives</h1></div>
    ${!list.length ? emptyState('calendar', 'No test drives booked', 'Open any car and press “Book a test drive” — it takes less than a minute.', '<a class="btn btn-primary" href="#/cars">Find a car</a>') :
      `<h2 style="font-size:1.1rem">Upcoming (${upcoming.length})</h2>${upcoming.map(row).join('') || '<p class="muted">No upcoming test drives.</p>'}
       ${past.length ? `<h2 style="font-size:1.1rem;margin-top:26px">Past & cancelled</h2>${past.map(row).join('')}` : ''}`}
  </div>`, 'My bookings');
  $$('[data-cancelb]', main).forEach((b) => (b.onclick = async () => {
    if (!(await confirmDialog({ title: 'Cancel test drive?', message: 'Your time slot will be released for other customers.', confirm: 'Cancel booking', danger: true }))) return;
    const l = Bookings.list(); l.find((x) => x.id === b.dataset.cancelb).status = 'Cancelled'; Bookings.save(l); Pages.bookings(); toast('Test drive cancelled', { type: 'info' });
  }));
  $$('[data-resched]', main).forEach((b) => (b.onclick = () => {
    const l = Bookings.list(); const bk = l.find((x) => x.id === b.dataset.resched); bk.status = 'Cancelled'; Bookings.save(l);
    TestDrive.open(DB.car(bk.carId)); toast('Pick a new time — your old slot was released', { type: 'info' });
  }));
  $$('[data-again]', main).forEach((b) => (b.onclick = () => TestDrive.open(DB.car(b.dataset.again))));
};

/* ---------------- SETTINGS ---------------- */
Pages.settings = () => {
  const s = settings();
  const main = render(`<div class="container" style="max-width:820px">
    ${breadcrumbs([['Home', '#/'], ['Settings']])}
    <div class="page-head"><h1>Settings</h1><p class="muted" style="margin:0">Changes are saved automatically.</p></div>
    <div class="card card-pad stack">
      <div><h3>Appearance</h3>
        <div class="radio-cards" style="grid-template-columns:repeat(3,1fr)" role="radiogroup" aria-label="Theme">
          ${[['light', 'sun', 'Light'], ['dark', 'moon', 'Dark'], ['system', 'settings', 'Same as device']].map(([v, ic, l]) => `<label class="radio-card"><input type="radio" name="theme" value="${v}" ${s.theme === v ? 'checked' : ''}>${icon(ic)} ${l}</label>`).join('')}
        </div></div>
      <div><h3>${icon('globe', 18)} Language</h3><p class="small muted" style="margin-top:0">Choose the language of the whole website.</p>
        <div class="radio-cards lang-cards" style="grid-template-columns:repeat(3,1fr);max-width:620px" role="radiogroup" aria-label="Language" data-no-i18n>
          ${Object.entries(LANGS).map(([k, L]) => `<label class="radio-card" lang="${k}"><input type="radio" name="lang" value="${k}" ${I18N.lang === k ? 'checked' : ''}> ${L.label}</label>`).join('')}
        </div></div>
      <div><h3>Text size</h3><div class="seg" role="group" aria-label="Text size">${[['s', 'Small'], ['m', 'Normal'], ['l', 'Large']].map(([v, l]) => `<button data-font="${v}" aria-pressed="${s.font === v}" style="padding:8px 16px">${l}</button>`).join('')}</div></div>
      <div><h3>Currency</h3><label class="sr-only" for="curSel">Currency</label>
        <select id="curSel" style="max-width:320px">${Object.keys(RATES).map((k) => `<option value="${k}" ${s.currency === k ? 'selected' : ''}>${k} — ${{ PKR: 'Pakistani Rupee', SAR: 'Saudi Riyal', AED: 'UAE Dirham', USD: 'US Dollar', EUR: 'Euro' }[k]}</option>`).join('')}</select>
        <p class="small muted" style="margin-top:6px">Example: Toyota Land Cruiser GXR = <b id="curEx">${money(DB.car('toyota-lc300-gxr-2025').pkr)}</b></p></div>
      <div id="ai"><h3>${icon('sparkle', 18)} AI assistant</h3>
        <p class="small muted" style="margin-top:0">AutoBot works offline using the store’s own data. Add a free <b>Google Gemini</b> key (or an Anthropic Claude key) so a real AI answers any question about our cars and parts.</p>
        <div class="radio-cards" style="grid-template-columns:repeat(3,1fr);max-width:620px" role="radiogroup" aria-label="Assistant mode">
          <label class="radio-card"><input type="radio" name="aimode" value="offline" ${AI.mode() === 'offline' ? 'checked' : ''}>${icon('bolt')} Smart offline</label>
          <label class="radio-card"><input type="radio" name="aimode" value="gemini" ${AI.mode() === 'gemini' ? 'checked' : ''} ${AI.gKey() ? '' : 'disabled'}>${icon('sparkle')} Gemini AI</label>
          <label class="radio-card"><input type="radio" name="aimode" value="claude" ${AI.mode() === 'claude' ? 'checked' : ''} ${AI.key() ? '' : 'disabled'}>${icon('sparkle')} Claude AI</label>
        </div>
        <div class="field" style="max-width:620px;margin-top:14px"><label for="gKey">Google Gemini API key <span class="badge badge-new">Free</span></label>
          <div class="pass-wrap"><input id="gKey" type="password" autocomplete="off" spellcheck="false" placeholder="${AI.gKey() ? '•••••••• saved — paste a new key to replace' : 'AIza…'}"><button type="button" class="icon-btn pass-eye" data-eye="gKey" aria-label="Show key">${icon('eye', 18)}</button></div>
          <small class="field-err" id="gKey-err"></small>
          <small class="hint">Get one free: <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener">aistudio.google.com → Get API key</a> → Create API key → copy it here. ${icon('lock', 12)} Saved only in this browser.</small></div>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" id="gSave">Save Gemini key</button><button class="btn btn-outline btn-sm" id="gTest" ${AI.gKey() ? '' : 'disabled'}>Test connection</button>${Store.get('geminiKey', '') ? '<button class="btn btn-ghost btn-sm" id="gDel" style="color:var(--danger)">Remove key</button>' : ''}<span class="small" id="gStatus" role="status">${AI.gKey() ? `<span class="muted">Model: ${esc(AI.gModel())}</span>` : ''}</span></div>
        <details style="margin-top:16px;max-width:620px"><summary class="small" style="cursor:pointer;font-weight:600">Use Claude instead (Anthropic key)</summary>
        <div class="field" style="margin-top:12px"><label for="aiKey">Anthropic API key</label>
          <div class="pass-wrap"><input id="aiKey" type="password" autocomplete="off" spellcheck="false" placeholder="${AI.key() ? '•••••••• saved — paste a new key to replace' : 'sk-ant-…'}"><button type="button" class="icon-btn pass-eye" data-eye="aiKey" aria-label="Show key">${icon('eye', 18)}</button></div>
          <small class="field-err" id="aiKey-err"></small>
          <small class="hint">Get one at console.anthropic.com → API keys. ${icon('lock', 12)} The key is saved only in this browser — use it for demos, never on a public website.</small></div>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" id="aiSave">Save key</button><button class="btn btn-outline btn-sm" id="aiTest" ${AI.key() ? '' : 'disabled'}>Test connection</button>${AI.key() ? '<button class="btn btn-ghost btn-sm" id="aiDel" style="color:var(--danger)">Remove key</button>' : ''}<span class="small" id="aiStatus" role="status"></span></div>
        </details>
      </div>
      <div><h3>Accessibility</h3><label class="switch"><input type="checkbox" id="motion" ${s.motion ? 'checked' : ''}> Reduce animations</label></div>
      <div><h3>Help</h3><button class="btn btn-outline" id="tourBtn">${icon('refresh', 16)} Show the welcome tour again</button></div>
      <div style="border-top:1px solid var(--border);padding-top:16px"><h3 style="color:var(--danger)">Reset</h3>
        <p class="small muted">Removes your cart, wishlist, garage, orders, bookings and admin changes from this browser.</p>
        <button class="btn btn-danger" id="resetBtn">${icon('trash', 16)} Reset demo data</button></div>
    </div></div>`, 'Settings');
  const upd = (patch) => { Store.set('settings', { ...settings(), ...patch }); applySettings(); $('#curEx', main).textContent = money(DB.car('toyota-lc300-gxr-2025').pkr); };
  $$('input[name=lang]', main).forEach((r) => (r.onchange = () => I18N.set(r.value)));
  $$('input[name=theme]', main).forEach((r) => (r.onchange = () => { upd({ theme: r.value }); toast(`Theme: ${r.value === 'system' ? 'same as device' : r.value}`); }));
  $$('[data-font]', main).forEach((b) => (b.onclick = () => { upd({ font: b.dataset.font }); $$('[data-font]', main).forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
  $('#curSel', main).onchange = (e) => { upd({ currency: e.target.value }); toast('All prices now shown in ' + e.target.value); };
  $('#motion', main).onchange = (e) => upd({ motion: e.target.checked });
  // AI assistant settings
  $$('input[name=aimode]', main).forEach((r) => (r.onchange = () => { Store.set('aiMode', r.value); toast(r.value === 'offline' ? 'AutoBot now works in smart offline mode' : 'AutoBot now answers with ' + AI.label(r.value)); Bot.modeLabel && $('#botMode') && Bot.modeLabel(); }));
  $('#gSave', main).onclick = () => {
    const v = $('#gKey', main).value.trim(), err = $('#gKey-err', main), f = $('#gKey', main).closest('.field');
    if (!/^[\w.-]{30,}$/.test(v)) { err.textContent = v ? 'That doesn’t look like a Gemini key. It is one long code (starting with “AIza” or “AQ.”) with no spaces.' : 'Please paste your Gemini API key first.'; f.classList.add('has-error'); $('#gKey', main).focus(); return; }
    f.classList.remove('has-error'); err.textContent = '';
    Store.set('geminiKey', v); Store.del('geminiModel'); Store.set('aiMode', 'gemini'); toast('Gemini key saved. AutoBot now uses Gemini AI.', { action: { label: 'Try it', fn: () => Bot.toggle(true) } }); Pages.settings();
    setTimeout(() => $('#gTest') && $('#gTest').click(), 200);
  };
  const gDel = $('#gDel', main);
  if (gDel) gDel.onclick = async () => { if (!(await confirmDialog({ title: 'Remove Gemini key?', message: 'AutoBot will switch back to smart offline mode.', confirm: 'Remove key', danger: true }))) return; Store.set('geminiKey', ''); Store.del('geminiModel'); Store.set('aiMode', AI.key() ? 'claude' : 'offline'); toast('Gemini key removed'); Pages.settings(); };
  $('#gTest', main).onclick = async () => {
    const st = $('#gStatus', main); st.className = 'small muted'; st.style.color = ''; st.textContent = 'Testing…';
    try {
      const keep = Store.get('aiMode', ''); Store.set('aiMode', 'gemini');
      const r = await AI.gemini({ system: 'You are a test.', messages: [{ role: 'user', content: 'Reply with just: OK' }] });
      Store.set('aiMode', keep || 'gemini');
      st.className = 'small'; st.style.color = 'var(--success)'; st.textContent = '✓ Connected to Gemini (' + r.model + ')';
    } catch (e) { st.className = 'small'; st.style.color = 'var(--danger)'; st.textContent = '✗ ' + (e.status === 400 || e.status === 401 || e.status === 403 ? 'Key not valid' : e.status === 429 ? 'Limit reached, try again in a minute' : e.status ? 'Error ' + e.status + ': ' + e.message : 'No internet / blocked'); }
  };
  $$('[data-eye]', main).forEach((b) => (b.onclick = () => { const i = $('#' + b.dataset.eye, main); const sh = i.type === 'password'; i.type = sh ? 'text' : 'password'; b.innerHTML = icon(sh ? 'eyeOff' : 'eye', 18); }));
  $('#aiSave', main).onclick = () => {
    const v = $('#aiKey', main).value.trim(), err = $('#aiKey-err', main);
    if (!/^sk-ant-[\w-]{20,}$/.test(v)) { err.textContent = 'That doesn’t look like an Anthropic key — it should start with “sk-ant-”.'; $('#aiKey', main).closest('.field').classList.add('has-error'); $('#aiKey', main).focus(); return; }
    Store.set('aiKey', v); Store.set('aiMode', 'claude'); toast('API key saved. AutoBot now uses Claude AI.', { action: { label: 'Try it', fn: () => Bot.toggle(true) } }); Pages.settings();
  };
  const delBtn = $('#aiDel', main);
  if (delBtn) delBtn.onclick = async () => { if (!(await confirmDialog({ title: 'Remove API key?', message: 'AutoBot will switch back to smart offline mode.', confirm: 'Remove key', danger: true }))) return; Store.set('aiKey', ''); Store.set('aiMode', 'offline'); toast('Key removed'); Pages.settings(); };
  $('#aiTest', main).onclick = async () => {
    const st = $('#aiStatus', main); st.className = 'small muted'; st.style.color = ''; st.textContent = 'Testing…';
    try {
      const client = await AI.client();
      const r = await client.messages.create({ model: AI.MODEL, max_tokens: 1000, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Reply with just: OK' }] });
      st.className = 'small'; st.style.color = 'var(--success)'; st.textContent = '✓ Connected to Claude (' + r.model + ')';
    } catch (e) { st.className = 'small'; st.style.color = 'var(--danger)'; st.textContent = '✗ ' + (e.status === 401 ? 'Key not valid' : e.status ? 'Error ' + e.status : 'No internet / blocked'); }
  };
  if (Router.parse().query.ai) setTimeout(() => { $('#ai', main).scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#gKey', main).focus({ preventScroll: true }); }, 350);
  $('#tourBtn', main).onclick = () => { Router.go('/'); setTimeout(() => Tour.start(), 400); };
  $('#resetBtn', main).onclick = async () => {
    if (!(await confirmDialog({ title: 'Reset all demo data?', message: 'This permanently deletes your cart, wishlist, garage, orders, bookings, reviews and admin edits in this browser. It cannot be undone.', confirm: 'Yes, reset everything', danger: true }))) return;
    ['cart', 'wish', 'compare', 'garage', 'garageActive', 'orders', 'bookings', 'reviews', 'builds', 'recent', 'promo', 'checkoutDraft', 'admin', 'promos', 'adminLog', 'aiInsight'].forEach((k) => Store.del(k));
    DB.reset(); DB.init();
    toast('Demo data reset'); Router.go('/');
  };
};
