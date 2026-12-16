/* =========================================================
   AutoVerse — Dealer / Admin panel
   Dashboard (AI insights, sales trend, best sellers), car inventory
   (featured, bulk price change, CSV export, AI descriptions), parts
   inventory, orders (filter, search, details, CSV), test drives,
   customers, promo codes and an activity log (every dealer action).
   ========================================================= */

Pages.admin = (p, q) => {
  if (!Store.get('admin')) {
    const main = render(`<div class="container" style="max-width:520px">
      ${breadcrumbs([['Home', '#/'], ['Dealer panel']])}
      <div class="card card-pad" style="margin-top:30px;text-align:center">
        <div class="success-icon" style="background:var(--surface-2);color:var(--text)">${icon('lock', 38)}</div>
        <h1 style="font-size:1.6rem">Dealer panel</h1>
        <p class="muted">Manage inventory, orders and test drives. This is a demo — no password needed.</p>
        <button class="btn btn-primary btn-lg btn-block" id="enterAdmin">${icon('user', 18)} Enter as demo dealer</button>
        <a class="btn btn-ghost btn-block" href="#/" style="margin-top:8px">Back to store</a>
      </div></div>`, 'Dealer panel');
    $('#enterAdmin', main).onclick = () => { Store.set('admin', true); toast('Welcome to the dealer panel'); Pages.admin(p, q); };
    return;
  }
  const sec = ['dash', 'cars', 'parts', 'orders', 'bookings', 'customers', 'promos', 'activity'].includes(q.sec) ? q.sec : 'dash';
  const lowStock = DB.parts.filter((x) => x.stock <= 5).length;
  const activeOrders = Orders.list().filter((o) => Orders.stage(o) >= 0 && Orders.stage(o) < 4).length;
  const upcoming = Bookings.list().filter((b) => b.status === 'Confirmed').length;
  const nav = [['dash', 'chart', 'Dashboard'], ['cars', 'car', 'Car inventory'], ['parts', 'box', `Parts inventory${lowStock ? ` <span class="badge badge-danger">${lowStock}</span>` : ''}`], ['orders', 'truck', `Orders${activeOrders ? ` <span class="badge badge-used">${activeOrders}</span>` : ''}`], ['bookings', 'calendar', `Test drives${upcoming ? ` <span class="badge badge-new">${upcoming}</span>` : ''}`], ['customers', 'user', 'Customers'], ['promos', 'badge', 'Promo codes'], ['activity', 'clock', 'Activity log']];
  const main = render(`<div class="container">
    ${breadcrumbs([['Home', '#/'], ['Dealer panel']])}
    <div class="admin-layout">
      <nav class="side-nav" aria-label="Dealer sections">
        ${nav.map(([k, ic, l]) => `<button data-sec="${k}" ${k === sec ? 'aria-current="page"' : ''}>${icon(ic, 18)} <span class="grow">${l}</span></button>`).join('')}
        <hr style="border:0;border-top:1px solid var(--border);width:100%">
        <button id="exitAdmin">${icon('logout', 18)} Exit dealer mode</button>
      </nav>
      <section id="adminBody" aria-live="polite"></section>
    </div></div>`, 'Dealer panel');
  $$('[data-sec]', main).forEach((b) => (b.onclick = () => Router.go('/admin' + (b.dataset.sec === 'dash' ? '' : '?sec=' + b.dataset.sec))));
  $('#exitAdmin', main).onclick = () => { Store.set('admin', false); Router.go('/'); toast('You left dealer mode', { type: 'info' }); };
  Admin[sec]($('#adminBody', main), q);
  Img.hydrate(main);
};

const Admin = {
  /* ---------- Dashboard ---------- */
  dash(root) {
    const cars = DB.cars, orders = Orders.list().filter((o) => o.status !== 'Cancelled');
    const invValue = cars.reduce((s, c) => s + c.pkr * c.stock, 0);
    const units = cars.reduce((s, c) => s + c.stock, 0);
    const revenue = orders.reduce((s, o) => s + o.totals.total, 0);
    const bookings = Bookings.list().filter((b) => b.status !== 'Cancelled');
    const low = DB.parts.filter((x) => x.stock <= 5).sort((a, b) => a.stock - b.stock);
    root.innerHTML = `<h1 style="font-size:1.6rem">Dashboard</h1><p class="muted">Live numbers from your store.</p>
      <div class="kpis">
        ${[['car', 'Inventory value', money(invValue, { short: true }), `${units} units across ${cars.length} models`], ['box', 'Parts in stock', num(DB.parts.reduce((s, x) => s + x.stock, 0)), `${low.length} items low on stock`], ['truck', 'Parts revenue', money(revenue, { short: true }), `${orders.length} order${orders.length === 1 ? '' : 's'}`], ['calendar', 'Test drives', bookings.length, `${bookings.filter((b) => b.status === 'Confirmed').length} upcoming`]]
          .map(([ic, l, v, t]) => `<div class="card kpi"><small>${icon(ic, 16)} ${l}</small><b>${v}</b><span class="small muted">${t}</span></div>`).join('')}
      </div>
      <div class="ai-insight" id="aiBox" style="margin-bottom:20px">
        <div class="row between" style="flex-wrap:wrap;gap:8px"><h3>${icon('sparkle', 18)} AI business insights</h3>
          <div class="row" style="gap:8px"><span class="small muted">${AI.mode() === 'offline' ? 'Offline analysis' : 'Powered by ' + AI.label()}</span><button class="btn btn-outline btn-sm" id="aiGen">${icon('refresh', 15)} ${Store.get('aiInsight') ? 'Refresh' : 'Generate'}</button></div></div>
        <div class="txt" id="aiTxt">${Store.get('aiInsight') ? Bot.md(Store.get('aiInsight')) : '<p class="muted small" style="margin:0">Click <b>Generate</b> to get a short summary of what to restock, what sells, and what to do today.</p>'}</div>
      </div>
      <div class="grid grid-2" style="margin-bottom:20px">
        <div class="card card-pad"><div class="row between"><h3>Sales — last 14 days</h3><button class="link-btn small" id="dlReport">${icon('download', 14)} Export report</button></div><div class="chart-box"><canvas id="c3" aria-label="Chart: parts revenue per day for the last 14 days"></canvas></div></div>
        <div class="card card-pad"><h3>Best-selling parts</h3>${Admin.bestSellers()}</div>
      </div>
      <div class="grid grid-2">
        <div class="card card-pad"><h3>Cars by region</h3><div class="chart-box"><canvas id="c1" aria-label="Chart: number of cars per region"></canvas></div></div>
        <div class="card card-pad"><h3>Stock value by body type</h3><div class="chart-box"><canvas id="c2" aria-label="Chart: stock value by body type"></canvas></div></div>
      </div>
      <div class="grid grid-2" style="margin-top:20px">
        <div class="card card-pad"><div class="row between"><h3>Low stock alerts</h3><a class="small" href="#/admin?sec=parts&low=1">Manage →</a></div>
          ${low.length ? `<table class="spec-table">${low.slice(0, 6).map((x) => `<tr><td>${esc(x.name)}</td><td class="low-stock" style="text-align:right">${x.stock} left</td></tr>`).join('')}</table>` : '<p class="muted">All parts are well stocked 👍</p>'}</div>
        <div class="card card-pad"><div class="row between"><h3>Recent orders</h3><a class="small" href="#/admin?sec=orders">All orders →</a></div>
          ${Orders.list().length ? `<table class="spec-table">${Orders.list().slice(0, 6).map((o) => `<tr><td><b>${o.id}</b><div class="small muted">${esc(o.ship.name)} · ${esc(o.ship.city)}</div></td><td style="text-align:right">${money(o.totals.total)}<div class="small muted">${Orders.stage(o) < 0 ? 'Cancelled' : ORDER_STEPS[Orders.stage(o)]}</div></td></tr>`).join('')}</table>` : '<p class="muted">No orders yet. Place one from the parts store to see it here.</p>'}</div>
      </div>`;
    const reg = Object.keys(REGIONS);
    Charts.make($('#c1', root), { type: 'doughnut', data: { labels: reg.map((k) => REGIONS[k].label), datasets: [{ data: reg.map((k) => cars.filter((c) => c.region === k).length), backgroundColor: ['#111827', '#2563eb', '#dc2626', '#f59e0b'], borderWidth: 0 }] }, options: { maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'right' } } } });
    // sales trend (last 14 days)
    const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + i); return d; });
    const perDay = days.map((d) => orders.filter((o) => { const t = new Date(o.created); t.setHours(0, 0, 0, 0); return +t === +d; }).reduce((s, o) => s + o.totals.total, 0));
    Charts.make($('#c3', root), { type: 'line', data: { labels: days.map((d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })), datasets: [{ label: 'Revenue', data: perDay, borderColor: '#2563eb', backgroundColor: 'rgba(37,99,235,.12)', fill: true, tension: 0.35, pointRadius: 3 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => money(c.raw) } } }, scales: { y: { beginAtZero: true, suggestedMax: 10000, ticks: { callback: (v) => money(v, { short: true }) } } } } });
    $('#dlReport', root).onclick = () => Admin.csv('autoverse-sales-report.csv', [['Date', 'Revenue (PKR)', 'Orders'], ...days.map((d, i) => [d.toISOString().slice(0, 10), perDay[i], orders.filter((o) => new Date(o.created).toDateString() === d.toDateString()).length])]);
    $('#aiGen', root).onclick = () => Admin.insights(root, { invValue, units, revenue, low, bookings });
    const bodies = [...new Set(cars.map((c) => c.body))];
    Charts.make($('#c2', root), { type: 'bar', data: { labels: bodies, datasets: [{ label: 'Stock value', data: bodies.map((b) => cars.filter((c) => c.body === b).reduce((s, c) => s + c.pkr * c.stock, 0)), backgroundColor: '#2563eb', borderRadius: 8 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => money(c.raw, { short: true }) } } }, scales: { y: { ticks: { callback: (v) => money(v, { short: true }) } } } } });
  },

  /* ---------- Car inventory ---------- */
  cars(root, q) {
    const term = (q.q || '').toLowerCase();
    const sortKey = q.sort || 'name', dir = q.dir === 'desc' ? -1 : 1;
    const sorters = { name: (c) => c.make + c.model, year: (c) => c.year, price: (c) => c.pkr, stock: (c) => c.stock };
    let list = DB.cars.filter((c) => (!q.region || c.region === q.region) && (!term || (c.make + ' ' + c.model + ' ' + c.variant).toLowerCase().includes(term)));
    list.sort((a, b) => { const x = sorters[sortKey](a), y = sorters[sortKey](b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
    const pg = paginate(list, +q.page || 1, 10);
    const th = (k, l) => `<th aria-sort="${sortKey === k ? (dir > 0 ? 'ascending' : 'descending') : 'none'}"><button data-sort="${k}">${l} ${sortKey === k ? (dir > 0 ? '▲' : '▼') : '↕'}</button></th>`;
    root.innerHTML = `<div class="row between"><div><h1 style="font-size:1.6rem;margin:0">Car inventory</h1><p class="muted">${DB.cars.length} models · ${DB.cars.reduce((s, c) => s + c.stock, 0)} units</p></div><div class="admin-tools"><button class="btn btn-outline" id="bulkBtn">${icon('calc', 17)} Bulk price change</button><button class="btn btn-outline" id="csvCars">${icon('download', 17)} Export CSV</button><button class="btn btn-primary" id="addCarBtn">${icon('plus', 18)} Add car</button></div></div>
      <div class="toolbar"><div class="input-icon grow" style="max-width:340px">${icon('search', 18)}<label class="sr-only" for="aq">Search inventory</label><input id="aq" type="search" placeholder="Search make or model" value="${esc(q.q || '')}"></div>
        <label class="sr-only" for="areg">Region</label><select id="areg" style="width:auto"><option value="">All regions</option>${Object.entries(REGIONS).map(([k, r]) => `<option value="${k}" ${q.region === k ? 'selected' : ''}>${r.label}</option>`).join('')}</select></div>
      ${list.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Photo</th>${th('name', 'Car')}${th('year', 'Year')}<th>Condition</th>${th('price', 'Price')}${th('stock', 'Stock')}<th>Actions</th></tr></thead><tbody>
        ${pg.slice.map((c) => `<tr><td>${Img.tag(c.img, c.must, 0, 'thumb', carName(c))}</td><td><a href="#/car/${c.id}"><b>${esc(c.make + ' ' + c.model)}</b></a><div class="small muted">${esc(c.variant)} · ${REGIONS[c.region].flag}</div></td><td>${c.year}</td><td><span class="badge ${c.cond === 'New' ? 'badge-new' : 'badge-used'}">${c.cond}</span></td><td class="nowrap">${money(c.pkr, { short: true })}</td>
          <td><div class="qty"><button data-st="${c.id}" data-d="-1" aria-label="Decrease stock" ${c.stock <= 0 ? 'disabled' : ''}>${icon('minus', 14)}</button><input value="${c.stock}" readonly aria-label="Stock" style="width:40px"><button data-st="${c.id}" data-d="1" aria-label="Increase stock">${icon('plus', 14)}</button></div></td>
          <td class="nowrap"><button class="icon-btn feat-star" data-feat="${c.id}" aria-pressed="${!!c.featured}" aria-label="${c.featured ? 'Remove from' : 'Show in'} featured cars: ${esc(carName(c))}" title="${c.featured ? 'Featured on home page (click to remove)' : 'Feature on home page'}">${icon('star', 18)}</button><button class="icon-btn" data-edit="${c.id}" aria-label="Edit ${esc(carName(c))}" title="Edit">${icon('edit', 18)}</button><button class="icon-btn" data-del="${c.id}" aria-label="Delete ${esc(carName(c))}" title="Delete" style="color:var(--danger)">${icon('trash', 18)}</button></td></tr>`).join('')}
      </tbody></table></div>${pagerHTML(pg, 10, [10])}` : emptyState('search', 'No cars found', 'Try a different search.')}`;
    const set = (o) => Router.setQuery({ sec: 'cars', ...o });
    $('#aq', root).oninput = debounce((e) => set({ q: e.target.value, page: '' }), 300);
    if (q.q != null) { const a = $('#aq', root); a.focus(); a.setSelectionRange(a.value.length, a.value.length); }
    $('#areg', root).onchange = (e) => set({ region: e.target.value, page: '' });
    $$('[data-sort]', root).forEach((b) => (b.onclick = () => set({ sort: b.dataset.sort, dir: sortKey === b.dataset.sort && dir > 0 ? 'desc' : '' })));
    bindPager(root, (pp) => set({ page: pp }), () => {});
    $$('[data-st]', root).forEach((b) => (b.onclick = () => { const c = DB.car(b.dataset.st); c.stock = Math.max(0, c.stock + +b.dataset.d); DB.saveCars(); Admin.cars(root, q); Img.hydrate(root); }));
    $$('[data-edit]', root).forEach((b) => (b.onclick = () => Admin.carForm(DB.car(b.dataset.edit), () => { Admin.cars(root, q); Img.hydrate(root); })));
    $('#addCarBtn', root).onclick = () => Admin.carForm(null, () => { Admin.cars(root, q); Img.hydrate(root); });
    $$('[data-feat]', root).forEach((b) => (b.onclick = () => { const c = DB.car(b.dataset.feat); c.featured = !c.featured; DB.saveCars(); Admin.log(`${c.featured ? 'Featured' : 'Un-featured'} ${carName(c)} on the home page`, 'star'); Admin.cars(root, q); Img.hydrate(root); toast(c.featured ? `${esc(carName(c))} now shows on the home page` : `${esc(carName(c))} removed from featured`, { type: 'info' }); }));
    $('#csvCars', root).onclick = () => Admin.csv('autoverse-cars.csv', [['ID', 'Make', 'Model', 'Variant', 'Year', 'Condition', 'Region', 'Price (PKR)', 'Stock', 'Featured'], ...DB.cars.map((c) => [c.id, c.make, c.model, c.variant, c.year, c.cond, REGIONS[c.region].label, Math.round(c.pkr), c.stock, c.featured ? 'yes' : 'no'])]);
    $('#bulkBtn', root).onclick = () => Admin.bulkPrice(() => { Admin.cars(root, q); Img.hydrate(root); });
    $$('[data-del]', root).forEach((b) => (b.onclick = async () => {
      const c = DB.car(b.dataset.del);
      if (!(await confirmDialog({ title: 'Delete this car?', message: `${esc(carName(c))} will be removed from the showroom.`, confirm: 'Delete', danger: true }))) return;
      const idx = DB.cars.indexOf(c); DB.cars.splice(idx, 1); DB.saveCars(); Admin.log(`Deleted car ${carName(c)}`, 'trash'); Admin.cars(root, q); Img.hydrate(root);
      toast(`Deleted ${esc(carName(c))}`, { type: 'info', undo: () => { DB.cars.splice(idx, 0, c); DB.saveCars(); Admin.cars(root, q); Img.hydrate(root); } });
    }));
  },
  carForm(c, done) {
    const v = c || { make: '', model: '', variant: '', year: 2025, cond: 'New', km: 0, region: 'jp', body: 'Sedan', fuel: 'Petrol', trans: 'Automatic', drive: 'FWD', cc: 1500, hp: 120, seats: 5, price: { cur: 'PKR', amt: 5000000 }, stock: 1, showroom: 'lhr' };
    const sel = (id, opts, cur) => `<select id="${id}">${opts.map((o) => (Array.isArray(o) ? `<option value="${o[0]}" ${o[0] === cur ? 'selected' : ''}>${o[1]}</option>` : `<option ${o === cur ? 'selected' : ''}>${o}</option>`)).join('')}</select>`;
    const el = Modal.open({
      title: c ? 'Edit car' : 'Add a new car', size: 'lg',
      body: `<form id="cf" novalidate><div class="form-grid">
        ${field('cfMake', 'Make', `<input id="cfMake" data-valid="required" value="${esc(v.make)}" placeholder="e.g. Toyota">`)}
        ${field('cfModel', 'Model', `<input id="cfModel" data-valid="required" value="${esc(v.model)}" placeholder="e.g. Corolla">`)}
        ${field('cfVar', 'Variant', `<input id="cfVar" data-valid="required" value="${esc(v.variant)}" placeholder="e.g. Altis X CVT-i 1.6">`)}
        ${field('cfYear', 'Model year', `<input id="cfYear" type="number" min="1990" max="2027" value="${v.year}">`)}
        ${field('cfCond', 'Condition', sel('cfCond', ['New', 'Used'], v.cond))}
        ${field('cfKm', 'Mileage (km)', `<input id="cfKm" type="number" min="0" value="${v.km}">`)}
        ${field('cfRegion', 'Region', sel('cfRegion', Object.entries(REGIONS).map(([k, r]) => [k, r.label]), v.region))}
        ${field('cfBody', 'Body type', sel('cfBody', ['Sedan', 'SUV', 'Hatchback', 'Pickup', 'Coupe'], v.body))}
        ${field('cfFuel', 'Fuel', sel('cfFuel', ['Petrol', 'Diesel', 'Hybrid', 'Electric'], v.fuel))}
        ${field('cfTrans', 'Gearbox', sel('cfTrans', ['Automatic', 'Manual'], v.trans))}
        ${field('cfCc', 'Engine (cc)', `<input id="cfCc" type="number" min="0" value="${v.cc}">`)}
        ${field('cfHp', 'Power (hp)', `<input id="cfHp" type="number" min="0" value="${v.hp}">`)}
        ${field('cfPrice', 'Price', `<input id="cfPrice" type="number" min="1" data-valid="required" value="${v.price.amt}">`)}
        ${field('cfCur', 'Currency', sel('cfCur', ['PKR', 'SAR', 'AED', 'USD', 'EUR'], v.price.cur))}
        ${field('cfStock', 'Units in stock', `<input id="cfStock" type="number" min="0" value="${v.stock}">`)}
        ${field('cfSr', 'Showroom', sel('cfSr', SHOWROOMS.map((s) => [s.id, s.name]), v.showroom))}
      </div>
      <div class="field" style="margin-top:6px"><div class="row between"><label for="cfDesc">Sales description <span class="muted small">(shown on the car page)</span></label><button type="button" class="btn btn-ghost btn-sm" id="cfAi">${icon('sparkle', 15)} Write with AI</button></div>
        <textarea id="cfDesc" rows="3" maxlength="600" placeholder="A short, honest description buyers will read first">${esc(v.desc || '')}</textarea></div></form>`,
      footer: `<button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-primary" data-ok>${c ? 'Save changes' : 'Add car'}</button>`,
    });
    liveValidate(el);
    $('#cfAi', el).onclick = async (e) => {
      const g = (id) => $('#' + id, el).value.trim(), btn = e.currentTarget, ta = $('#cfDesc', el);
      if (!g('cfMake') || !g('cfModel')) { toast('Fill in make and model first', { type: 'error' }); return; }
      const info = { make: g('cfMake'), model: g('cfModel'), variant: g('cfVar'), year: g('cfYear'), cond: g('cfCond'), km: g('cfKm'), region: REGIONS[g('cfRegion')].label, body: g('cfBody'), fuel: g('cfFuel'), trans: g('cfTrans'), cc: g('cfCc'), hp: g('cfHp'), city: SHOWROOMS.find((x) => x.id === g('cfSr')).city, features: (c && c.features) || [] };
      btn.disabled = true; const old = btn.innerHTML; btn.innerHTML = `${icon('sparkle', 15)} Writing…`;
      ta.value = await Admin.writeDesc(info, (t) => (ta.value = t));
      btn.disabled = false; btn.innerHTML = old; ta.focus();
    };
    $('[data-x]', el).onclick = () => Modal.close();
    $('[data-ok]', el).onclick = () => {
      if (!validateAll(el)) return;
      const g = (id) => $('#' + id, el).value;
      const data = { make: g('cfMake').trim(), model: g('cfModel').trim(), variant: g('cfVar').trim(), year: +g('cfYear'), cond: g('cfCond'), km: g('cfCond') === 'New' ? 0 : +g('cfKm'), region: g('cfRegion'), body: g('cfBody'), fuel: g('cfFuel'), trans: g('cfTrans'), cc: +g('cfCc'), hp: +g('cfHp'), price: { cur: g('cfCur'), amt: +g('cfPrice') }, stock: +g('cfStock'), showroom: g('cfSr'), desc: g('cfDesc').trim() };
      if (c) Object.assign(c, data, { key: modelKey(data.make, data.model), pkr: toPKR(data.price) });
      else DB.cars.unshift(DB.prepCar({ ...data, id: slug(data.make + '-' + data.model + '-' + data.year + '-' + Date.now().toString(36)).replace(/\s+/g, '-'), drive: 'FWD', torque: '—', kmpl: 12, seats: 5, spec: REGIONS[data.region].label, origin: '—', colors: ['Pearl White', 'Jet Black'], features: ['Added by dealer'], rating: 4.0, reviews: 0, img: data.make + ' ' + data.model, must: data.model.toLowerCase().split(' ')[0] }));
      DB.saveCars(); Modal.close(); done();
      Admin.log(c ? `Edited ${data.make} ${data.model}` : `Added ${data.make} ${data.model} to the showroom`, c ? 'edit' : 'plus');
      toast(c ? 'Car updated' : `${esc(data.make + ' ' + data.model)} added to the showroom`);
    };
  },

  /* ---------- Parts inventory ---------- */
  parts(root, q) {
    const term = (q.q || '').toLowerCase();
    let list = DB.parts.filter((x) => (!q.cat || x.cat === q.cat) && (!q.low || x.stock <= 5) && (!term || (x.name + x.brand + x.partNo).toLowerCase().includes(term)));
    if (q.low) list.sort((a, b) => a.stock - b.stock);
    const pg = paginate(list, +q.page || 1, 10);
    root.innerHTML = `<h1 style="font-size:1.6rem;margin:0">Parts inventory</h1><p class="muted">${DB.parts.length} parts · click the price to edit it</p>
      <div class="toolbar"><div class="input-icon grow" style="max-width:340px">${icon('search', 18)}<label class="sr-only" for="pq2">Search parts</label><input id="pq2" type="search" placeholder="Search name, brand or part no." value="${esc(q.q || '')}"></div>
        <label class="sr-only" for="pcat">Category</label><select id="pcat" style="width:auto"><option value="">All categories</option>${PART_CATEGORIES.map((c) => `<option value="${c.id}" ${q.cat === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select>
        <label class="switch"><input type="checkbox" id="plow" ${q.low ? 'checked' : ''}> Low stock only</label></div>
      ${list.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Part</th><th>Type</th><th>Price</th><th>Stock</th><th></th></tr></thead><tbody>
        ${pg.slice.map((x) => `<tr><td><a href="#/part/${x.id}"><b>${esc(x.name)}</b></a><div class="small muted">${esc(x.brand)} · #${esc(x.partNo)}</div></td><td><span class="badge">${x.type}</span></td>
          <td><button class="link-btn nowrap" data-price="${x.id}" title="Edit price">${money(x.pkr)} ${icon('edit', 13)}</button></td>
          <td><div class="row" style="gap:8px;flex-wrap:nowrap"><div class="qty"><button data-pst="${x.id}" data-d="-1" aria-label="Decrease stock" ${x.stock <= 0 ? 'disabled' : ''}>${icon('minus', 14)}</button><input value="${x.stock}" readonly aria-label="Stock" style="width:48px"><button data-pst="${x.id}" data-d="1" aria-label="Increase stock">${icon('plus', 14)}</button></div>${x.stock <= 5 ? '<span class="low-stock small">Low</span>' : ''}</div></td>
          <td><button class="btn btn-outline btn-sm" data-restock="${x.id}">+10 restock</button></td></tr>`).join('')}
      </tbody></table></div>${pagerHTML(pg, 10, [10])}` : emptyState('box', 'No parts found', 'Try another search or category.')}`;
    const set = (o) => Router.setQuery({ sec: 'parts', ...o });
    $('#pq2', root).oninput = debounce((e) => set({ q: e.target.value, page: '' }), 300);
    if (q.q != null) { const a = $('#pq2', root); a.focus(); a.setSelectionRange(a.value.length, a.value.length); }
    $('#pcat', root).onchange = (e) => set({ cat: e.target.value, page: '' });
    $('#plow', root).onchange = (e) => set({ low: e.target.checked ? 1 : '', page: '' });
    bindPager(root, (pp) => set({ page: pp }), () => {});
    const redraw = () => Admin.parts(root, q);
    $$('[data-pst]', root).forEach((b) => (b.onclick = () => { const x = DB.part(b.dataset.pst); x.stock = Math.max(0, x.stock + +b.dataset.d); DB.saveParts(); redraw(); }));
    $$('[data-restock]', root).forEach((b) => (b.onclick = () => { const x = DB.part(b.dataset.restock); x.stock += 10; DB.saveParts(); redraw(); Admin.log(`Restocked ${x.name} (+10, now ${x.stock})`, 'box'); toast(`${esc(x.name)} restocked — now ${x.stock}`, { undo: () => { x.stock -= 10; DB.saveParts(); redraw(); } }); }));
    $$('[data-price]', root).forEach((b) => (b.onclick = () => {
      const x = DB.part(b.dataset.price);
      const el = Modal.open({ title: 'Edit price', size: 'sm', body: `<p class="muted small">${esc(x.name)}</p>${field('np', 'New price (PKR)', `<input id="np" type="number" min="1" value="${x.pkr}" data-valid="required">`)}`, footer: '<button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-primary" data-ok>Save</button>' });
      $('[data-x]', el).onclick = () => Modal.close();
      $('[data-ok]', el).onclick = () => { const v = +$('#np', el).value; if (!(v > 0)) return toast('Price must be more than 0', { type: 'error' }); const old = x.pkr; x.pkr = v; DB.saveParts(); Modal.close(); redraw(); Admin.log(`Changed price of ${x.name}: ${money(old)} → ${money(v)}`, 'edit'); toast(`Price changed ${money(old)} → ${money(v)}`, { undo: () => { x.pkr = old; DB.saveParts(); redraw(); } }); };
      $('#np', el).onkeydown = (e) => e.key === 'Enter' && $('[data-ok]', el).click();
    }));
  },

  /* ---------- Orders ---------- */
  orders(root, q = {}) {
    const all = Orders.list(), term = (q.q || '').toLowerCase();
    const groups = [['', 'All'], ['active', 'In progress'], ['done', 'Delivered'], ['cx', 'Cancelled']];
    const inGroupOf = (o, f) => { const s = Orders.stage(o); return !f || (f === 'active' ? s >= 0 && s < 4 : f === 'done' ? s === 4 : s < 0); };
    const list = all.filter((o) => inGroupOf(o, q.f) && (!term || (o.id + ' ' + o.ship.name + ' ' + o.ship.city + ' ' + o.ship.phone).toLowerCase().includes(term)));
    root.innerHTML = `<div class="row between" style="flex-wrap:wrap;gap:10px"><div><h1 style="font-size:1.6rem;margin:0">Orders</h1><p class="muted">Move orders forward as they are packed and shipped.</p></div>${all.length ? `<button class="btn btn-outline" id="csvOrders">${icon('download', 17)} Export CSV</button>` : ''}</div>
      ${all.length ? `<div class="toolbar"><div class="input-icon grow" style="max-width:300px">${icon('search', 18)}<label class="sr-only" for="oq">Search orders</label><input id="oq" type="search" placeholder="Order ID, name, city or phone" value="${esc(q.q || '')}"></div>
        <div class="row" role="group" aria-label="Filter by status" style="gap:6px">${groups.map(([k, l]) => `<button class="chip sm" data-of="${k}" aria-pressed="${(q.f || '') === k}">${l} <span class="muted">${all.filter((o) => inGroupOf(o, k)).length}</span></button>`).join('')}</div></div>` : ''}
      ${list.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th><th></th></tr></thead><tbody>
        ${list.map((o) => { const s = Orders.stage(o); return `<tr><td><b>${o.id}</b><div class="small muted">${timeAgo(o.created)}</div></td><td>${esc(o.ship.name)}<div class="small muted">${esc(o.ship.city)} · ${esc(o.ship.phone)}</div></td><td>${money(o.totals.total)}</td><td>${{ cod: 'COD', jazz: 'Wallet', bank: 'Bank' }[o.pay]}</td>
          <td>${s < 0 ? '<span class="badge badge-danger">Cancelled</span>' : `<label class="sr-only" for="os-${o.id}">Status</label><select id="os-${o.id}" data-ost="${o.id}" style="width:auto;min-height:36px;padding:4px 8px">${ORDER_STEPS.map((st, i) => `<option value="${i}" ${i === s ? 'selected' : ''}>${st}</option>`).join('')}</select>`}</td>
          <td><button class="btn btn-ghost btn-sm" data-ov="${o.id}">Details</button></td></tr>`; }).join('')}
      </tbody></table></div>` : all.length ? emptyState('search', 'No matching orders', 'Try another search or status.') : emptyState('truck', 'No orders yet', 'Orders placed in the parts store appear here.', '<a class="btn btn-primary" href="#/parts">Open the store</a>')}`;
    const set = (o) => Router.setQuery({ sec: 'orders', ...o });
    const oq = $('#oq', root);
    if (oq) { oq.oninput = debounce((e) => set({ q: e.target.value }), 300); if (q.q != null) { oq.focus(); oq.setSelectionRange(oq.value.length, oq.value.length); } }
    $$('[data-of]', root).forEach((b) => (b.onclick = () => set({ f: b.dataset.of })));
    $$('[data-ost]', root).forEach((s) => (s.onchange = () => { const l = Orders.list(); l.find((o) => o.id === s.dataset.ost).manualStage = +s.value; Orders.save(l); Admin.log(`Order ${s.dataset.ost} moved to “${ORDER_STEPS[+s.value]}”`, 'truck'); toast(`Order ${s.dataset.ost} → ${ORDER_STEPS[+s.value]}`); }));
    const csv = $('#csvOrders', root);
    if (csv) csv.onclick = () => Admin.csv('autoverse-orders.csv', [['Order', 'Date', 'Customer', 'Phone', 'City', 'Items', 'Promo', 'Total (PKR)', 'Payment', 'Status'], ...all.map((o) => [o.id, new Date(o.created).toISOString().slice(0, 16).replace('T', ' '), o.ship.name, o.ship.phone, o.ship.city, (o.items || []).map((i) => i.qty + 'x ' + i.name).join('; '), o.promo || '', o.totals.total, o.pay, Orders.stage(o) < 0 ? 'Cancelled' : ORDER_STEPS[Orders.stage(o)]])]);
    $$('[data-ov]', root).forEach((b) => (b.onclick = () => {
      const o = all.find((x) => x.id === b.dataset.ov), s = Orders.stage(o);
      const el = Modal.open({ title: 'Order ' + o.id, body: `<p class="muted small" style="margin-top:0">${fmtDate(o.created)} · ${s < 0 ? 'Cancelled' : ORDER_STEPS[s]} · ${{ cod: 'Cash on delivery', jazz: 'Mobile wallet', bank: 'Bank transfer' }[o.pay] || o.pay}</p>
        <table class="spec-table">${(o.items || []).map((i) => `<tr><td>${i.qty} × ${esc(i.name)}</td><td style="text-align:right">${money(i.price * i.qty)}</td></tr>`).join('')}
        ${o.totals.discount ? `<tr><td>Promo ${esc(o.promo || '')}</td><td style="text-align:right;color:var(--success)">− ${money(o.totals.discount)}</td></tr>` : ''}<tr><td>Delivery</td><td style="text-align:right">${o.totals.delivery ? money(o.totals.delivery) : 'Free'}</td></tr><tr><th>Total</th><th style="text-align:right">${money(o.totals.total)}</th></tr></table>
        <h3 style="margin:16px 0 4px;font-size:1rem">Deliver to</h3><p style="margin:0">${esc(o.ship.name)} · ${esc(o.ship.phone)}<br>${esc(o.ship.address || '')}, ${esc(o.ship.city)}${o.ship.notes ? `<br><span class="muted small">Note: ${esc(o.ship.notes)}</span>` : ''}</p>`,
        footer: `<a class="btn btn-outline" href="tel:${esc(o.ship.phone)}">${icon('phone', 16)} Call customer</a><button class="btn btn-primary" data-x>Close</button>` });
      $('[data-x]', el).onclick = () => Modal.close();
    }));
  },

  /* ---------- Bookings ---------- */
  bookings(root) {
    const list = Bookings.list();
    root.innerHTML = `<h1 style="font-size:1.6rem;margin:0">Test drives</h1><p class="muted">Confirm, complete or cancel customer test drives.</p>
      ${list.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Car</th><th>Customer</th><th>When</th><th>Showroom</th><th>Status</th><th></th></tr></thead><tbody>
        ${list.map((b) => { const c = DB.car(b.carId); return `<tr><td><b>${c ? esc(carName(c)) : '—'}</b><div class="small muted">${b.id}</div></td><td>${esc(b.name)}<div class="small muted">${esc(b.phone)} · ${b.license ? 'has licence' : 'no licence'}</div></td><td class="nowrap">${fmtDate(b.date)}<div class="small muted">${b.time}</div></td><td>${esc(SHOWROOMS.find((s) => s.id === b.showroom).city)}</td>
          <td><span class="badge ${b.status === 'Cancelled' ? 'badge-danger' : b.status === 'Completed' ? '' : 'badge-new'}">${b.status}</span></td>
          <td class="nowrap">${b.status === 'Confirmed' ? `<button class="btn btn-outline btn-sm" data-done="${b.id}">Mark done</button> <button class="btn btn-ghost btn-sm" data-cx="${b.id}" style="color:var(--danger)">Cancel</button>` : ''}</td></tr>`; }).join('')}
      </tbody></table></div>` : emptyState('calendar', 'No test drives yet', 'Bookings from customers will appear here.')}`;
    const upd = (id, status) => { const l = Bookings.list(); l.find((b) => b.id === id).status = status; Bookings.save(l); Admin.bookings(root); Admin.log(`Test drive ${id} marked ${status.toLowerCase()}`, 'calendar'); toast(`Booking ${id} marked ${status.toLowerCase()}`); };
    $$('[data-done]', root).forEach((b) => (b.onclick = () => upd(b.dataset.done, 'Completed')));
    $$('[data-cx]', root).forEach((b) => (b.onclick = async () => { if (await confirmDialog({ title: 'Cancel this test drive?', message: 'The customer will be notified by SMS.', confirm: 'Cancel booking', danger: true })) upd(b.dataset.cx, 'Cancelled'); }));
  },

  /* ---------- Customers (built from orders + test drives) ---------- */
  customerList() {
    const map = {};
    const key = (name, phone) => (String(phone || '').replace(/\D/g, '').slice(-10) || String(name).toLowerCase());
    Orders.list().forEach((o) => {
      const k = key(o.ship.name, o.ship.phone), c = (map[k] = map[k] || { name: o.ship.name, phone: o.ship.phone, city: o.ship.city, orders: [], drives: [], last: 0 });
      c.orders.push(o); c.last = Math.max(c.last, o.created);
    });
    Bookings.list().forEach((b) => {
      const k = key(b.name, b.phone), c = (map[k] = map[k] || { name: b.name, phone: b.phone, city: SHOWROOMS.find((s) => s.id === b.showroom).city, orders: [], drives: [], last: 0 });
      c.drives.push(b); c.last = Math.max(c.last, b.created || new Date(b.date).getTime() || 0);
    });
    return Object.values(map).map((c) => ({ ...c, spent: c.orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + o.totals.total, 0) })).sort((a, b) => b.spent - a.spent || b.last - a.last);
  },
  customers(root, q = {}) {
    const all = this.customerList(), term = (q.q || '').toLowerCase();
    const list = all.filter((c) => !term || (c.name + ' ' + c.phone + ' ' + c.city).toLowerCase().includes(term));
    const tier = (c) => (c.spent >= 50000 ? ['badge-gold', 'Gold'] : c.orders.length >= 2 ? ['badge-used', 'Regular'] : ['badge-new', 'New']);
    root.innerHTML = `<div class="row between" style="flex-wrap:wrap;gap:10px"><div><h1 style="font-size:1.6rem;margin:0">Customers</h1><p class="muted">Everyone who ordered parts or booked a test drive.</p></div>${all.length ? `<button class="btn btn-outline" id="csvCust">${icon('download', 17)} Export CSV</button>` : ''}</div>
      ${all.length ? `<div class="kpis" style="grid-template-columns:repeat(3,1fr)">
        <div class="card kpi"><small>${icon('user', 16)} Customers</small><b>${all.length}</b><span class="small muted">${all.filter((c) => c.orders.length > 1).length} came back again</span></div>
        <div class="card kpi"><small>${icon('cart', 16)} Average spend</small><b>${money(all.reduce((s, c) => s + c.spent, 0) / Math.max(1, all.filter((c) => c.orders.length).length), { short: true })}</b><span class="small muted">per buying customer</span></div>
        <div class="card kpi"><small>${icon('calendar', 16)} Test-drive leads</small><b>${all.filter((c) => c.drives.length && !c.orders.length).length}</b><span class="small muted">booked a drive, no order yet</span></div></div>
      <div class="toolbar"><div class="input-icon grow" style="max-width:320px">${icon('search', 18)}<label class="sr-only" for="cq">Search customers</label><input id="cq" type="search" placeholder="Name, phone or city" value="${esc(q.q || '')}"></div></div>` : ''}
      ${list.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Customer</th><th>City</th><th>Orders</th><th>Test drives</th><th>Total spent</th><th>Last seen</th><th></th></tr></thead><tbody>
        ${list.map((c, i) => { const [cls, t] = tier(c); return `<tr><td><b>${esc(c.name)}</b> <span class="badge ${cls}">${t}</span><div class="small muted">${esc(c.phone || '')}</div></td><td>${esc(c.city || '—')}</td><td>${c.orders.length}</td><td>${c.drives.length}</td><td class="nowrap"><b>${money(c.spent)}</b></td><td class="small muted nowrap">${c.last ? timeAgo(c.last) : '—'}</td><td><button class="btn btn-ghost btn-sm" data-cv="${all.indexOf(c)}">History</button></td></tr>`; }).join('')}
      </tbody></table></div>` : all.length ? emptyState('search', 'No matching customers', 'Try a different name or phone number.') : emptyState('user', 'No customers yet', 'Customers appear here after their first order or test-drive booking.', '<a class="btn btn-primary" href="#/parts">Open the store</a>')}`;
    const cq = $('#cq', root);
    if (cq) { cq.oninput = debounce((e) => Router.setQuery({ sec: 'customers', q: e.target.value }), 300); if (q.q != null) { cq.focus(); cq.setSelectionRange(cq.value.length, cq.value.length); } }
    const csv = $('#csvCust', root);
    if (csv) csv.onclick = () => Admin.csv('autoverse-customers.csv', [['Name', 'Phone', 'City', 'Orders', 'Test drives', 'Total spent (PKR)'], ...all.map((c) => [c.name, c.phone, c.city, c.orders.length, c.drives.length, c.spent])]);
    $$('[data-cv]', root).forEach((b) => (b.onclick = () => {
      const c = all[+b.dataset.cv];
      const rows = [...c.orders.map((o) => ({ t: o.created, h: `${icon('box', 16)} <span class="grow">Order <b>${o.id}</b> · ${(o.items || []).length} item(s)</span><b>${money(o.totals.total)}</b>` })), ...c.drives.map((d) => { const car = DB.car(d.carId); return { t: d.created || new Date(d.date).getTime(), h: `${icon('car', 16)} <span class="grow">Test drive · ${car ? esc(carName(car)) : '—'} · ${fmtDate(d.date)}</span><span class="badge">${d.status}</span>` }; })].sort((a, b) => b.t - a.t);
      const el = Modal.open({ title: esc(c.name), body: `<p class="muted small" style="margin-top:0">${esc(c.phone || '')} · ${esc(c.city || '')} · spent ${money(c.spent)}</p><ul class="activity">${rows.map((r) => `<li style="align-items:center">${r.h}</li>`).join('')}</ul>`, footer: `${c.phone ? `<a class="btn btn-outline" href="https://wa.me/${String(c.phone).replace(/\D/g, '').replace(/^0/, '92')}" target="_blank" rel="noopener">${icon('phone', 16)} WhatsApp</a>` : ''}<button class="btn btn-primary" data-x>Close</button>` });
      $('[data-x]', el).onclick = () => Modal.close();
    }));
  },

  /* ---------- Promo codes ---------- */
  promos(root) {
    const list = Promos.all();
    const used = (code) => Orders.list().filter((o) => o.promo === code && o.status !== 'Cancelled');
    const state = (p) => (!p.active ? ['', 'Paused'] : p.expires && !Promos.valid(p) ? ['badge-danger', 'Expired'] : ['badge-new', 'Active']);
    root.innerHTML = `<div class="row between" style="flex-wrap:wrap;gap:10px"><div><h1 style="font-size:1.6rem;margin:0">Promo codes</h1><p class="muted">Create discount codes customers can type at checkout.</p></div><button class="btn btn-primary" id="newPromo">${icon('plus', 18)} New code</button></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>Code</th><th>Discount</th><th>Valid until</th><th>Used</th><th>Discount given</th><th>Status</th><th></th></tr></thead><tbody>
        ${list.map((p, i) => { const [cls, st] = state(p), u = used(p.code); return `<tr><td><span class="code-tag">${esc(p.code)}</span><div class="small muted">${esc(p.label)}</div></td><td><b>${p.pct}%</b></td><td class="nowrap">${p.expires ? fmtDate(p.expires) : 'No end date'}</td><td>${u.length}×</td><td class="nowrap">${money(u.reduce((s, o) => s + (o.totals.discount || 0), 0))}</td><td><span class="badge ${cls}">${st}</span></td>
          <td class="nowrap"><label class="switch" title="${p.active ? 'Pause' : 'Turn on'} this code"><input type="checkbox" data-pt="${i}" ${p.active ? 'checked' : ''} aria-label="${esc(p.code)} active"></label><button class="icon-btn" data-pd="${i}" aria-label="Delete code ${esc(p.code)}" style="color:var(--danger)">${icon('trash', 18)}</button></td></tr>`; }).join('')}
      </tbody></table></div>
      <p class="small muted" style="margin-top:12px">${icon('info', 14)} Paused and expired codes stop working at checkout right away.</p>`;
    const save = (l, msg, ic) => { Promos.save(l); Admin.log(msg, ic || 'badge'); Admin.promos(root); };
    $$('[data-pt]', root).forEach((c) => (c.onchange = () => { const l = Promos.all(); l[+c.dataset.pt].active = c.checked; save(l, `${c.checked ? 'Turned on' : 'Paused'} promo code ${l[+c.dataset.pt].code}`); toast(`${l[+c.dataset.pt].code} ${c.checked ? 'is active' : 'is paused'}`, { type: 'info' }); }));
    $$('[data-pd]', root).forEach((b) => (b.onclick = async () => {
      const l = Promos.all(), i = +b.dataset.pd, p = l[i];
      if (!(await confirmDialog({ title: `Delete ${esc(p.code)}?`, message: 'Customers will no longer be able to use this code.', confirm: 'Delete code', danger: true }))) return;
      l.splice(i, 1); save(l, `Deleted promo code ${p.code}`, 'trash');
      toast(`Deleted ${esc(p.code)}`, { type: 'info', undo: () => { const l2 = Promos.all(); l2.splice(i, 0, p); save(l2, `Restored promo code ${p.code}`); } });
    }));
    $('#newPromo', root).onclick = () => {
      const el = Modal.open({ title: 'New promo code', size: 'sm', body: `<form id="pf" novalidate>
        ${field('pc', 'Code', `<input id="pc" maxlength="16" placeholder="e.g. EID20" style="text-transform:uppercase" data-valid="required">`)}
        ${field('pp', 'Discount (%)', `<input id="pp" type="number" min="1" max="50" value="10" data-valid="required">`)}
        ${field('pl', 'Short description', `<input id="pl" maxlength="40" placeholder="e.g. Eid sale — 20% off">`)}
        ${field('pe', 'Valid until (optional)', `<input id="pe" type="date" min="${new Date().toISOString().slice(0, 10)}">`)}</form>`,
        footer: '<button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-primary" data-ok>Create code</button>' });
      $('[data-x]', el).onclick = () => Modal.close();
      const err = (id, m) => { const f = $('#' + id, el).closest('.field'); f.classList.add('has-error'); const e = $('.field-err', f); if (e) e.textContent = m; $('#' + id, el).focus(); };
      $('[data-ok]', el).onclick = () => {
        $$('.has-error', el).forEach((f) => f.classList.remove('has-error'));
        const code = $('#pc', el).value.trim().toUpperCase().replace(/\s+/g, ''), pct = +$('#pp', el).value;
        if (!/^[A-Z0-9]{3,16}$/.test(code)) return err('pc', 'Use 3–16 letters or numbers, no spaces.');
        if (Promos.all().some((p) => p.code === code)) return err('pc', `${code} already exists.`);
        if (!(pct >= 1 && pct <= 50)) return err('pp', 'Choose a discount between 1% and 50%.');
        const l = Promos.all(); l.unshift({ code, pct, label: $('#pl', el).value.trim() || `${pct}% off everything`, expires: $('#pe', el).value, active: true, created: Date.now() });
        Modal.close(); save(l, `Created promo code ${code} (${pct}% off)`, 'plus'); toast(`Code <b>${code}</b> created — customers can use it now`);
      };
      $('#pc', el).onkeydown = (e) => e.key === 'Enter' && (e.preventDefault(), $('[data-ok]', el).click());
    };
  },

  /* ---------- Activity log ---------- */
  log(text, ic = 'info') { const l = Store.get('adminLog', []); l.unshift({ t: Date.now(), text, ic }); Store.set('adminLog', l.slice(0, 150)); },
  activity(root) {
    const l = Store.get('adminLog', []);
    root.innerHTML = `<div class="row between" style="flex-wrap:wrap;gap:10px"><div><h1 style="font-size:1.6rem;margin:0">Activity log</h1><p class="muted">Every change made in the dealer panel, newest first.</p></div>${l.length ? `<button class="btn btn-ghost" id="clearLog" style="color:var(--danger)">${icon('trash', 16)} Clear log</button>` : ''}</div>
      <div class="card card-pad">${l.length ? `<ul class="activity">${l.map((a) => `<li><span class="ic">${icon(a.ic, 16)}</span><div class="grow">${esc(a.text)}<div class="small muted">${timeAgo(a.t)} · ${new Date(a.t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</div></div></li>`).join('')}</ul>` : emptyState('clock', 'Nothing here yet', 'Changes you make — prices, stock, orders, promo codes — will be listed here.')}</div>`;
    const c = $('#clearLog', root);
    if (c) c.onclick = async () => { if (await confirmDialog({ title: 'Clear the activity log?', message: 'This removes the history of dealer changes from this browser.', confirm: 'Clear log', danger: true })) { Store.set('adminLog', []); Admin.activity(root); toast('Activity log cleared', { type: 'info' }); } };
  },

  /* ---------- Helpers ---------- */
  csv(name, rows) {
    const cell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const blob = new Blob(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(`Downloaded <b>${esc(name)}</b> — opens in Excel`);
  },
  bestSellers() {
    const tally = {};
    Orders.list().filter((o) => o.status !== 'Cancelled').forEach((o) => (o.items || []).forEach((i) => { tally[i.id] = tally[i.id] || { name: i.name, qty: 0, rev: 0 }; tally[i.id].qty += i.qty; tally[i.id].rev += i.qty * i.price; }));
    const top = Object.values(tally).sort((a, b) => b.qty - a.qty).slice(0, 5);
    if (!top.length) return '<p class="muted">No sales yet. When customers buy parts, the top sellers show here.</p>';
    const max = top[0].qty;
    return `<div class="stack" style="gap:12px">${top.map((t, i) => `<div><div class="row between small"><span>${esc(t.name)}</span><b>${t.qty} sold</b></div><div class="mini-bar"><span class="track"><i style="width:${(t.qty / max) * 100}%;animation-delay:${i * 80}ms"></i></span></div></div>`).join('')}</div>`;
  },
  bulkPrice(done) {
    const makes = [...new Set(DB.cars.map((c) => c.make))].sort();
    const el = Modal.open({ title: 'Bulk price change', size: 'sm', body: `<p class="muted small" style="margin-top:0">Raise or lower the price of many cars at once — for example after a dollar-rate change.</p>
      ${field('bpR', 'Region', `<select id="bpR"><option value="">All regions</option>${Object.entries(REGIONS).map(([k, r]) => `<option value="${k}">${r.label}</option>`).join('')}</select>`)}
      ${field('bpM', 'Make', `<select id="bpM"><option value="">All makes</option>${makes.map((m) => `<option>${esc(m)}</option>`).join('')}</select>`)}
      ${field('bpP', 'Change (%)', `<input id="bpP" type="number" min="-50" max="50" step="0.5" value="5">`)}
      <p class="small" id="bpPrev" role="status" style="margin:4px 0 0"></p>`,
      footer: '<button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-primary" data-ok>Apply change</button>' });
    const pick = () => DB.cars.filter((c) => (!$('#bpR', el).value || c.region === $('#bpR', el).value) && (!$('#bpM', el).value || c.make === $('#bpM', el).value));
    const prev = () => { const n = pick().length, p = +$('#bpP', el).value || 0; $('#bpPrev', el).innerHTML = n ? `<b>${n}</b> car${n > 1 ? 's' : ''} will go ${p >= 0 ? 'up' : 'down'} by <b>${Math.abs(p)}%</b>.` : '<span style="color:var(--danger)">No cars match — change the region or make.</span>'; };
    ['bpR', 'bpM', 'bpP'].forEach((id) => ($('#' + id, el).oninput = prev)); prev();
    $('[data-x]', el).onclick = () => Modal.close();
    $('[data-ok]', el).onclick = () => {
      const list = pick(), p = +$('#bpP', el).value;
      if (!list.length || !p || Math.abs(p) > 50) return toast(!list.length ? 'No cars match' : 'Enter a change between -50% and 50%', { type: 'error' });
      const before = list.map((c) => [c, { ...c.price }, c.pkr]);
      list.forEach((c) => { c.price = { ...c.price, amt: Math.round(c.price.amt * (1 + p / 100)) }; c.pkr = toPKR(c.price); });
      DB.saveCars(); Modal.close(); done();
      Admin.log(`Bulk price change ${p > 0 ? '+' : ''}${p}% on ${list.length} car(s)`, 'calc');
      toast(`${list.length} prices changed by ${p > 0 ? '+' : ''}${p}%`, { undo: () => { before.forEach(([c, pr, pk]) => { c.price = pr; c.pkr = pk; }); DB.saveCars(); done(); Admin.log('Undid the last bulk price change', 'refresh'); } });
    };
  },
  /* AI writes a car description; works offline too (template) */
  async writeDesc(c, onText) {
    const offline = () => `${c.cond === 'New' ? 'Brand-new' : `Well-kept, ${num(+c.km || 0)} km driven`} ${c.year} ${c.make} ${c.model} ${c.variant} in ${c.region} trim. ${c.cc ? (c.cc / 1000).toFixed(1) + 'L ' : ''}${c.fuel.toLowerCase()} engine with ${c.hp} hp and a smooth ${c.trans.toLowerCase()} gearbox — ${c.body === 'SUV' ? 'roomy and confident on any road' : c.body === 'Hatchback' ? 'easy to park and light on fuel' : 'comfortable for daily drives and long trips'}. ${c.cond === 'Used' ? 'Inspected and certified by our team. ' : ''}See it today at our ${c.city} showroom or book a test drive online.`;
    if (AI.mode() === 'offline') { toast('Written with the offline template. Add a Gemini key in Settings for real AI writing.', { type: 'info' }); return offline(); }
    try {
      const r = await AI.chat({
        system: 'You write short, honest car listings for a Pakistani car showroom website. 2–3 sentences, max 70 words, plain English, no emojis, no markdown, no made-up features or prices.',
        messages: [{ role: 'user', content: 'Write the listing for this car: ' + JSON.stringify(c) }],
        onText,
      });
      return (r.text || '').trim() || offline();
    } catch (e) { toast(`AI could not write it (${AI.why(e)}). Used the offline template.`, { type: 'error' }); return offline(); }
  },
  /* AI dashboard insights; offline analysis if no AI key */
  async insights(root, d) {
    const box = $('#aiTxt', root), btn = $('#aiGen', root);
    const top = Object.values(Orders.list().reduce((m, o) => { (o.items || []).forEach((i) => { m[i.id] = m[i.id] || { name: i.name, qty: 0 }; m[i.id].qty += i.qty; }); return m; }, {})).sort((a, b) => b.qty - a.qty);
    const outCars = DB.cars.filter((c) => c.stock === 0);
    const facts = { inventoryValuePKR: Math.round(d.invValue), carUnits: d.units, carModels: DB.cars.length, carsOutOfStock: outCars.map(carName).slice(0, 5), partsRevenuePKR: d.revenue, orders: Orders.list().length, activeOrders: Orders.list().filter((o) => Orders.stage(o) >= 0 && Orders.stage(o) < 4).length, lowStockParts: d.low.slice(0, 6).map((x) => `${x.name} (${x.stock} left)`), topSellingParts: top.slice(0, 3).map((t) => `${t.name} (${t.qty})`), upcomingTestDrives: d.bookings.filter((b) => b.status === 'Confirmed').length, promoCodesActive: Promos.all().filter((p) => Promos.valid(p)).map((p) => p.code) };
    const offline = () => [
      `- **Restock first:** ${d.low.length ? d.low.slice(0, 3).map((x) => `${x.name} (${x.stock} left)`).join(', ') : 'nothing — all parts are well stocked'}.`,
      `- **Sales:** ${facts.orders ? `${facts.orders} order(s), ${money(d.revenue)} parts revenue${top[0] ? `; best seller is ${top[0].name}` : ''}` : 'no parts orders yet — try sharing a promo code like AUTO10'}.`,
      `- **Showroom:** ${d.units} cars worth ${money(d.invValue, { short: true })}${outCars.length ? `; ${outCars.length} model(s) out of stock (${outCars.slice(0, 2).map(carName).join(', ')})` : ''}.`,
      `- **Today:** ${facts.upcomingTestDrives ? `confirm ${facts.upcomingTestDrives} upcoming test drive(s)` : 'no test drives booked'}${facts.activeOrders ? ` and pack ${facts.activeOrders} open order(s)` : ''}.`,
    ].join('\n');
    btn.disabled = true;
    box.innerHTML = '<div class="shimmer-line" style="width:92%"></div><div class="shimmer-line" style="width:78%"></div><div class="shimmer-line" style="width:85%"></div>';
    let text;
    if (AI.mode() === 'offline') { await new Promise((r) => setTimeout(r, 500)); text = offline(); }
    else {
      try {
        const r = await AI.chat({
          system: 'You are a business assistant for a Pakistani car showroom and spare-parts shop. Using ONLY the JSON facts given, write exactly 4 short bullet points (start each with "- " and a **bold** 2–3 word title) telling the dealer what matters and what to do today. Use Rs and lacs/crore. No intro, no outro.',
          messages: [{ role: 'user', content: JSON.stringify(facts) }],
          onText: (t) => (box.innerHTML = Bot.md(t)),
        });
        text = r.text.trim() || offline();
      } catch (e) { text = `(${AI.label()} unavailable: ${AI.why(e)}. Offline analysis below.)\n` + offline(); }
    }
    Store.set('aiInsight', text);
    box.innerHTML = Bot.md(text); btn.disabled = false; btn.innerHTML = `${icon('refresh', 15)} Refresh`;
  },
};
