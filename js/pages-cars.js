/* =========================================================
   AutoVerse — Showroom: listing, car detail, test drive,
   compare, showrooms map
   ========================================================= */

const PRICE_STEPS = [0, 2500000, 5000000, 7500000, 10000000, 15000000, 25000000, 50000000, 100000000, 200000000];
const SORTS = {
  featured: ['Featured first', (a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.rating - a.rating],
  priceAsc: ['Price: low to high', (a, b) => a.pkr - b.pkr],
  priceDesc: ['Price: high to low', (a, b) => b.pkr - a.pkr],
  newest: ['Newest model year', (a, b) => b.year - a.year || a.km - b.km],
  power: ['Most powerful', (a, b) => b.hp - a.hp],
  economy: ['Best fuel average', (a, b) => (b.kmpl || 30) - (a.kmpl || 30)],
  rating: ['Highest rated', (a, b) => b.rating - a.rating],
};
const listOf = (v) => (v ? String(v).split(',').filter(Boolean) : []);

function filterCars(q, skip = '') {
  const term = (q.q || '').toLowerCase().trim();
  const makes = listOf(q.make), bodies = listOf(q.body), fuels = listOf(q.fuel);
  return DB.cars.filter((c) =>
    (!term || [c.make, c.model, c.variant, c.year, c.body, c.fuel, c.spec, REGIONS[c.region].label].join(' ').toLowerCase().includes(term)) &&
    (skip === 'region' || !q.region || c.region === q.region) &&
    (skip === 'make' || !makes.length || makes.includes(c.make)) &&
    (skip === 'body' || !bodies.length || bodies.includes(c.body)) &&
    (skip === 'fuel' || !fuels.length || fuels.includes(c.fuel)) &&
    (!q.cond || c.cond === q.cond) &&
    (!q.trans || c.trans === q.trans) &&
    (!q.showroom || c.showroom === q.showroom) &&
    (!q.min || c.pkr >= +q.min) &&
    (!q.max || c.pkr <= +q.max) &&
    (!q.seats || c.seats >= +q.seats) &&
    (!q.ymin || c.year >= +q.ymin));
}

/* ---------------- LISTING ---------------- */
Pages.cars = (params, q) => {
  const focusId = document.activeElement && document.activeElement.id;
  const caret = document.activeElement && document.activeElement.selectionStart;
  const sort = SORTS[q.sort] ? q.sort : 'featured';
  const per = +q.per || 12;
  const view = q.view === 'list' ? 'list' : 'grid';
  const results = filterCars(q).sort(SORTS[sort][1]);
  const pg = paginate(results, +q.page || 1, per);
  const regionBase = filterCars(q, 'region');
  const facet = (skip, keyFn) => { const m = {}; filterCars(q, skip).forEach((c) => (m[keyFn(c)] = (m[keyFn(c)] || 0) + 1)); return m; };
  const makeCounts = facet('make', (c) => c.make);
  const bodyCounts = facet('body', (c) => c.body);
  const fuelCounts = facet('fuel', (c) => c.fuel);
  const allMakes = [...new Set(DB.cars.map((c) => c.make))].sort();
  const allBodies = [...new Set(DB.cars.map((c) => c.body))];
  const allFuels = [...new Set(DB.cars.map((c) => c.fuel))];
  const sel = { make: listOf(q.make), body: listOf(q.body), fuel: listOf(q.fuel) };
  const showroom = q.showroom && SHOWROOMS.find((s) => s.id === q.showroom);

  // Active filter chips (so the user always sees what is applied)
  const chips = [];
  if (q.q) chips.push(['q', `“${q.q}”`]);
  if (q.region) chips.push(['region', REGIONS[q.region]?.label]);
  sel.make.forEach((m) => chips.push(['make:' + m, m]));
  sel.body.forEach((m) => chips.push(['body:' + m, m]));
  sel.fuel.forEach((m) => chips.push(['fuel:' + m, m]));
  if (q.cond) chips.push(['cond', q.cond]);
  if (q.trans) chips.push(['trans', q.trans]);
  if (q.min) chips.push(['min', 'From ' + money(+q.min, { short: true })]);
  if (q.max) chips.push(['max', 'Up to ' + money(+q.max, { short: true })]);
  if (q.seats) chips.push(['seats', q.seats + '+ seats']);
  if (q.ymin) chips.push(['ymin', q.ymin + ' or newer']);
  if (showroom) chips.push(['showroom', showroom.city + ' showroom']);

  const checkList = (name, all, counts, chosen) => all.map((v) => `<label class="check"><input type="checkbox" data-multi="${name}" value="${esc(v)}" ${chosen.includes(v) ? 'checked' : ''}> ${esc(v)} <span class="n">${counts[v] || 0}</span></label>`).join('');

  const main = render(`
  <div class="container">
    ${breadcrumbs([['Home', '#/'], ['Showroom', '#/cars'], ...(q.region ? [[REGIONS[q.region].label]] : [])].map((b, i, a) => (i === a.length - 1 ? [b[0]] : b)))}
    <div class="page-head row between">
      <div><h1>${q.region ? REGIONS[q.region].flag + ' ' + REGIONS[q.region].label + ' cars' : 'Car showroom'}</h1>
      <p class="muted" style="margin:0">${q.region ? REGIONS[q.region].desc : 'New and inspected used cars from the Gulf, Europe, Japan and Asia.'}</p></div>
    </div>
    ${q.smart ? SmartSearch.bannerHTML(q.smart, 'cars') : SmartSearch.boxHTML('carSmart')}
    <div class="tabs" role="tablist" aria-label="Region">
      <a role="tab" href="#/cars${qs({ ...q, region: '', page: '' })}" aria-selected="${!q.region}">All regions <span class="n">${regionBase.length}</span></a>
      ${Object.entries(REGIONS).map(([k, r]) => `<a role="tab" href="#/cars${qs({ ...q, region: k, page: '' })}" aria-selected="${q.region === k}">${r.flag} ${r.short} <span class="n">${regionBase.filter((c) => c.region === k).length}</span></a>`).join('')}
    </div>
    <div class="listing">
      <aside class="filters" id="filters" aria-label="Filters">
        <h3>Filters ${chips.length ? `<button class="link-btn small" data-clear>Clear all</button>` : ''}<button class="icon-btn filter-close filter-toggle" aria-label="Close filters">${icon('x')}</button></h3>
        <div class="f-group">
          <label class="f-title" for="fq">Search</label>
          <div class="input-icon">${icon('search', 18)}<input id="fq" type="search" placeholder="Make, model, variant…" value="${esc(q.q || '')}"></div>
        </div>
        <details class="f-group" open><summary>Make ${icon('chevronD', 16)}</summary>${checkList('make', allMakes, makeCounts, sel.make)}</details>
        <details class="f-group" open><summary>Body type ${icon('chevronD', 16)}</summary>
          <div class="row" style="gap:8px">${allBodies.map((b) => `<button class="chip" data-multi-chip="body" data-v="${b}" aria-pressed="${sel.body.includes(b)}">${b} <span class="muted tiny">${bodyCounts[b] || 0}</span></button>`).join('')}</div></details>
        <details class="f-group" open><summary>Price range ${icon('chevronD', 16)}</summary>
          <div class="range-row">
            <label class="sr-only" for="fmin">Minimum price</label>
            <select id="fmin">${PRICE_STEPS.slice(0, -1).map((v) => `<option value="${v || ''}" ${+q.min === v || (!q.min && !v) ? 'selected' : ''}>${v ? money(v, { short: true }) : 'No min'}</option>`).join('')}</select>
            <span class="muted">to</span>
            <label class="sr-only" for="fmax">Maximum price</label>
            <select id="fmax"><option value="">No max</option>${PRICE_STEPS.slice(1).map((v) => `<option value="${v}" ${+q.max === v ? 'selected' : ''} ${q.min && v <= +q.min ? 'disabled' : ''}>${money(v, { short: true })}</option>`).join('')}</select>
          </div></details>
        <details class="f-group" open><summary>Condition ${icon('chevronD', 16)}</summary>
          <div class="seg" role="group" aria-label="Condition">${['', 'New', 'Used'].map((v) => `<button data-single="cond" data-v="${v}" aria-pressed="${(q.cond || '') === v}">${v || 'Any'}</button>`).join('')}</div></details>
        <details class="f-group"><summary>Fuel ${icon('chevronD', 16)}</summary>${checkList('fuel', allFuels, fuelCounts, sel.fuel)}</details>
        <details class="f-group"><summary>Transmission & seats ${icon('chevronD', 16)}</summary>
          <div class="seg" role="group" aria-label="Transmission" style="margin-bottom:10px">${['', 'Automatic', 'Manual'].map((v) => `<button data-single="trans" data-v="${v}" aria-pressed="${(q.trans || '') === v}">${v || 'Any'}</button>`).join('')}</div>
          <label class="sr-only" for="fseats">Minimum seats</label>
          <select id="fseats"><option value="">Any number of seats</option><option value="5" ${q.seats === '5' ? 'selected' : ''}>5+ seats</option><option value="7" ${q.seats === '7' ? 'selected' : ''}>7+ seats (family)</option></select></details>
      </aside>

      <section aria-label="Results">
        <div class="toolbar">
          <button class="btn btn-outline btn-sm filter-toggle" id="openFilters">${icon('filter', 16)} Filters ${chips.length ? `(${chips.length})` : ''}</button>
          <span class="count" aria-live="polite">${results.length} ${results.length === 1 ? 'car' : 'cars'} found</span>
          <span class="grow"></span>
          <label class="sr-only" for="sortSel">Sort by</label>
          <select id="sortSel" style="width:auto">${Object.entries(SORTS).map(([k, [l]]) => `<option value="${k}" ${k === sort ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <div class="seg" role="group" aria-label="Layout">
            <button data-view="grid" aria-pressed="${view === 'grid'}" aria-label="Grid view">${icon('grid', 18)}</button>
            <button data-view="list" aria-pressed="${view === 'list'}" aria-label="List view">${icon('list', 18)}</button>
          </div>
        </div>
        ${chips.length ? `<div class="active-filters" aria-label="Active filters">${chips.map(([k, l]) => `<button class="chip active" data-rm="${esc(k)}" aria-label="Remove filter ${esc(l)}">${esc(l)} <span class="x">${icon('x', 14)}</span></button>`).join('')}</div>` : ''}
        ${results.length
          ? `<div class="grid grid-3 ${view === 'list' ? 'list-view' : ''}">${pg.slice.map(carCard).join('')}</div>${pagerHTML(pg, per, [6, 12, 24, 48])}`
          : emptyState('car', 'No cars match your filters', 'Try removing a filter or widening the price range. Popular searches: Land Cruiser, Civic, Hybrid.', '<button class="btn btn-primary" data-clear>Clear all filters</button>')}
      </section>
    </div>
  </div>`, q.region ? REGIONS[q.region].label + ' cars' : 'Showroom');

  // --- wiring ---
  const set = (o) => Router.setQuery({ smart: '', ...o, page: o.page || '' });
  const fq = $('#fq', main);
  fq.oninput = debounce(() => set({ q: fq.value.trim() }), 300);
  $$('[data-multi]', main).forEach((cb) => (cb.onchange = () => {
    const name = cb.dataset.multi;
    const vals = $$(`[data-multi="${name}"]:checked`, main).map((x) => x.value);
    set({ [name]: vals.join(',') });
  }));
  $$('[data-multi-chip]', main).forEach((b) => (b.onclick = () => {
    const name = b.dataset.multiChip; const cur = listOf(q[name]); const v = b.dataset.v;
    set({ [name]: (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]).join(',') });
  }));
  $$('[data-single]', main).forEach((b) => (b.onclick = () => set({ [b.dataset.single]: b.dataset.v })));
  $('#fmin', main).onchange = (e) => set({ min: e.target.value, max: q.max && +q.max <= +e.target.value ? '' : q.max });
  $('#fmax', main).onchange = (e) => set({ max: e.target.value });
  $('#fseats', main).onchange = (e) => set({ seats: e.target.value });
  $('#sortSel', main).onchange = (e) => set({ sort: e.target.value === 'featured' ? '' : e.target.value });
  $$('[data-view]', main).forEach((b) => (b.onclick = () => Router.setQuery({ view: b.dataset.view === 'grid' ? '' : 'list' })));
  $$('[data-rm]', main).forEach((b) => (b.onclick = () => {
    const [k, v] = b.dataset.rm.split(':');
    if (v) set({ [k]: listOf(q[k]).filter((x) => x !== v).join(','), smart: '' }); else set({ [k]: '', smart: '' });
  }));
  SmartSearch.bindBox(main, 'carSmart');
  $$('[data-clear]', main).forEach((b) => (b.onclick = () => {
    const old = location.hash;
    Router.go('/cars' + qs({ sort: q.sort, view: q.view }));
    toast('All filters cleared', { type: 'info', undo: () => (location.hash = old) });
  }));
  bindPager(main, (p) => Router.setQuery({ page: p > 1 ? p : '' }), (n) => Router.setQuery({ per: n === 12 ? '' : n, page: '' }));
  const filters = $('#filters', main);
  $('#openFilters', main).onclick = () => { filters.classList.add('show'); $('#drawerBackdrop').classList.add('show'); };
  $('.filter-close', main).onclick = () => { filters.classList.remove('show'); $('#drawerBackdrop').classList.remove('show'); };
  if (focusId && $('#' + focusId, main)) { const el = $('#' + focusId, main); el.focus(); if (caret != null && el.setSelectionRange) try { el.setSelectionRange(caret, caret); } catch {} }
};
function qs(o) {
  const c = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null));
  const s = new URLSearchParams(c).toString();
  return s ? '?' + s : '';
}

/* ---------------- CAR DETAIL ---------------- */
function sampleReviews(c) {
  const names = ['Hamza R.', 'Ayesha K.', 'Usman T.', 'Fatima Z.', 'Bilal A.', 'Omar S.', 'Sana M.'];
  const lines = [
    `Test drove the ${c.model} last month — smooth, quiet and the staff explained everything clearly.`,
    `Great value for the price. ${c.fuel === 'Hybrid' || c.fuel === 'Electric' ? 'Fuel savings are real!' : 'Average is as advertised.'}`,
    `Comfortable for long drives (Lahore to Islamabad without any fatigue). Build quality feels solid.`,
    `Booking process on AutoVerse was very simple. The inspection report matched the car exactly.`,
    `Maintenance parts are easy to find here, which made the decision easier for me.`,
  ];
  let h = [...c.id].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  return [0, 1, 2].map((i) => ({ name: names[(h + i * 3) % names.length], rating: [5, 4, 5, 4, 5][(h + i) % 5], text: lines[(h + i * 2) % lines.length], date: Date.now() - (i + 1) * 86400000 * ((h % 9) + 3) }));
}

Pages.car = ({ id }, q) => {
  const c = DB.car(id);
  if (!c) return Pages.notFound();
  Recent.push(c.id);
  const sr = showroomOf(c);
  const mp = marketPrice(c.price);
  const tab = q.tab || 'overview';
  const emi = Math.round(((c.pkr * 0.7) * (0.18 / 12)) / (1 - Math.pow(1 + 0.18 / 12, -60)));
  const fitting = DB.parts.filter((p) => !p.fits.includes('*') && fitStatus(p, c) === 'yes').slice(0, 8);
  const similar = DB.cars.filter((x) => x.id !== c.id && (x.body === c.body || x.region === c.region) && Math.abs(x.pkr - c.pkr) / c.pkr < 0.45).slice(0, 4);
  const userReviews = Store.get('reviews', {})[c.id] || [];
  const reviews = [...userReviews, ...sampleReviews(c)];
  const avg = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) + c.rating * c.reviews) / (reviews.length + c.reviews) : c.rating;

  const tabs = [['overview', 'Overview'], ['specs', 'Specifications'], ['build', 'Build & price'], ...(c.inspect ? [['inspection', 'Inspection report']] : []), ['finance', 'Finance'], ['reviews', `Reviews`]];

  const main = render(`
  <div class="container">
    ${breadcrumbs([['Home', '#/'], ['Showroom', '#/cars'], [REGIONS[c.region].label, '#/cars?region=' + c.region], [`${c.make} ${c.model}`]])}
    <div class="detail">
      <div class="detail-main">
        <div class="gallery-main" id="gMain" tabindex="0" aria-label="Photo gallery. Use left and right arrow keys to change photo.">
          ${Img.tag(c.img, c.must, 0, '', carName(c))}
          <button class="icon-btn nav-arrow prev" aria-label="Previous photo">${icon('chevronL')}</button>
          <button class="icon-btn nav-arrow next" aria-label="Next photo">${icon('chevron')}</button>
          <span class="counter" id="gCount">1 / 1</span>
          <a class="credit" id="gCredit" target="_blank" rel="noopener"></a>
        </div>
        <div class="thumbs" id="gThumbs">${[0, 1, 2, 3, 4].map((i) => `<button aria-label="Photo ${i + 1}" aria-current="${i === 0}" data-i="${i}">${Img.tag(c.img, c.must, i, '', carName(c) + ' photo ' + (i + 1))}</button>`).join('')}</div>

        <div class="tabs" role="tablist" style="margin-top:28px">${tabs.map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}${k === 'reviews' ? ` <span class="n">${reviews.length + c.reviews}</span>` : ''}</button>`).join('')}</div>
        <div id="tabBody"></div>
      </div>

      <aside class="buy-box card card-pad" aria-label="Price and actions">
        <div class="row" style="gap:6px">
          <span class="badge ${c.cond === 'New' ? 'badge-new' : 'badge-used'}">${c.cond}${c.cond === 'Used' ? ' · ' + num(c.km) + ' km' : ''}</span>
          <span class="badge">${REGIONS[c.region].flag} ${esc(c.spec)}</span>
          ${c.featured ? '<span class="badge badge-gold">★ Featured</span>' : ''}
        </div>
        <h1 style="font-size:1.7rem;margin:12px 0 2px">${esc(carName(c))}</h1>
        <p class="muted" style="margin:0 0 6px">${esc(c.variant)}</p>
        <div>${stars(avg, reviews.length + c.reviews)}</div>
        <div class="price" style="margin-top:12px">${money(c.pkr)}</div>
        <div class="price-sub">${mp ? `${mp} ${REGIONS[c.region].short} market price · converted at today’s rate` : 'Ex-showroom price in Pakistan'}</div>
        <button class="link-btn small" data-tab-link="finance" style="margin-top:6px">or about ${money(emi)}/month with 30% down → </button>
        <div class="key-specs">
          ${[['gauge', 'Mileage', kmText(c)], ['engine', 'Engine', c.fuel === 'Electric' ? 'Electric' : num(c.cc) + ' cc'], ['sparkle', 'Power', c.hp + ' hp'], ['fuel', c.fuel === 'Electric' ? 'Range' : 'Fuel average', avgText(c)], ['settings', 'Gearbox', c.trans], ['car', 'Drive', c.drive], ['user', 'Seats', c.seats], ['globe', 'Made in', c.origin]]
            .map(([ic, l, v]) => `<div>${icon(ic, 18)}<span><small>${l}</small><b>${esc(v)}</b></span></div>`).join('')}
        </div>
        <button class="btn btn-primary btn-lg btn-block" id="bookTD">${icon('calendar', 18)} Book a test drive</button>
        <div class="row" style="margin-top:10px;gap:8px">
          <button class="btn btn-outline grow" id="cmpBtn" aria-pressed="${Compare.has(c.id)}">${icon('compare', 17)} <span>${Compare.has(c.id) ? 'In compare ✓' : 'Compare'}</span></button>
          <button class="btn btn-outline grow" id="favBtn" aria-pressed="${Wish.has('cars', c.id)}">${icon('heart', 17)} <span>${Wish.has('cars', c.id) ? 'Saved' : 'Save'}</span></button>
          <button class="btn btn-outline" id="shareBtn" aria-label="Copy link to this car">${icon('share', 17)}</button>
        </div>
        <div class="notice" style="margin-top:16px">${icon('pin')}<div><b>${esc(sr.name)}</b><br><span class="small">${esc(sr.address)} · ${esc(sr.hours)}</span><br><a class="small" href="#/showrooms?s=${sr.id}">View on map</a> · <a class="small" href="tel:${sr.phone.replace(/\s/g, '')}">${esc(sr.phone)}</a></div></div>
        <p class="small muted" style="margin:12px 0 0">${c.stock <= 1 ? '⚠ Only 1 unit available — book soon.' : `${c.stock} units available.`}</p>
      </aside>
    </div>

    ${fitting.length ? `<section class="section" style="padding-bottom:0">
      <div class="section-head"><div><h2>Parts that fit this ${esc(c.model)}</h2><p>Genuine & OEM parts checked for the ${c.year} model.</p></div><button class="btn btn-outline btn-sm" id="shopParts">Shop all parts for this car</button></div>
      <div class="scroll-x">${fitting.map(partCard).join('')}</div></section>` : ''}
    ${similar.length ? `<section class="section"><div class="section-head"><div><h2>Similar cars</h2><p>Same type or region, similar budget.</p></div></div><div class="grid grid-4">${similar.map(carCard).join('')}</div></section>` : ''}
  </div>`, carName(c));

  // ----- Gallery -----
  let gi = 0, gList = [];
  const gMain = $('#gMain', main);
  const showPhoto = (i) => {
    if (!gList.length) return;
    gi = (i + gList.length) % gList.length;
    const wrap = $('.img-wrap', gMain);
    wrap.outerHTML = Img.tag(c.img, c.must, gi, '', carName(c));
    Img.hydrate(gMain);
    $('#gCount', main).textContent = `${gi + 1} / ${gList.length}`;
    const p = gList[gi];
    const cr = $('#gCredit', main);
    cr.textContent = `📷 ${p.artist || 'Wikimedia Commons'} · ${p.license || 'CC'}`;
    cr.href = p.page || 'https://commons.wikimedia.org';
    $$('#gThumbs button', main).forEach((b) => b.setAttribute('aria-current', +b.dataset.i === gi));
  };
  Img.get(c.img, c.must).then((list) => {
    if (!main.isConnected || !gMain.isConnected) return; // user already left this page
    gList = list;
    $$('#gThumbs button', main).forEach((b) => { if (+b.dataset.i >= list.length) b.remove(); });
    if (list.length <= 1) $$('.nav-arrow', gMain).forEach((b) => b.classList.add('hide'));
    if (list.length) showPhoto(0); else $('#gCount', main)?.classList.add('hide');
  });
  $('.prev', gMain).onclick = () => showPhoto(gi - 1);
  $('.next', gMain).onclick = () => showPhoto(gi + 1);
  gMain.onkeydown = (e) => { if (e.key === 'ArrowLeft') showPhoto(gi - 1); if (e.key === 'ArrowRight') showPhoto(gi + 1); };
  $$('#gThumbs button', main).forEach((b) => (b.onclick = () => showPhoto(+b.dataset.i)));

  // ----- Buy box actions -----
  $('#bookTD', main).onclick = () => TestDrive.open(c);
  $('#cmpBtn', main).onclick = (e) => {
    const on = Compare.toggle(c.id);
    const b = e.currentTarget; const inList = Compare.has(c.id);
    b.setAttribute('aria-pressed', inList); b.querySelector('span').textContent = inList ? 'In compare ✓' : 'Compare';
    if (on) toast(`Added to compare (${Compare.get().length}/3)`, { action: { label: 'Compare now', fn: () => Router.go('/compare') } });
  };
  $('#favBtn', main).onclick = (e) => { const on = Wish.toggle('cars', c.id); e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.querySelector('span').textContent = on ? 'Saved' : 'Save'; };
  $('#shareBtn', main).onclick = () => copyText(location.href).then((ok) => toast(ok ? 'Link copied — share it on WhatsApp or anywhere' : 'Copy failed — please copy the address bar', { type: ok ? 'success' : 'error' }));
  const sp = $('#shopParts', main);
  if (sp) sp.onclick = () => { const ex = Garage.list().find((g) => g.make === c.make && g.model === c.model && +g.year === c.year); if (ex) Garage.setActive(ex.id); else Garage.add({ make: c.make, model: c.model, year: c.year, km: c.km, nick: '' }); Router.go('/parts?fit=1'); };

  // ----- Tabs -----
  const tabBody = $('#tabBody', main);
  const showTab = (k) => {
    $$('[data-tab]', main).forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === k));
    history.replaceState(null, '', '#/car/' + c.id + (k === 'overview' ? '' : '?tab=' + k));
    tabBody.innerHTML = CarTabs[k](c, { reviews, avg });
    CarTabs.bind[k] && CarTabs.bind[k](tabBody, c);
  };
  $$('[data-tab]', main).forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
  $$('[data-tab-link]', main).forEach((b) => (b.onclick = () => { showTab(b.dataset.tabLink); $('.tabs', main).scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  showTab(tabs.find((t) => t[0] === tab) ? tab : 'overview');
};

const CarTabs = {
  overview: (c) => `<div class="stack">
    ${c.desc ? `<p style="font-size:1.05rem;line-height:1.65">${esc(c.desc)}</p>` : ''}
    <p>${esc(c.year + ' ' + c.make + ' ' + c.model + ' ' + c.variant)} — ${c.cond === 'New' ? 'brand new, zero meter' : `used, ${num(c.km)} km driven, inspected and certified`}. ${esc(c.spec)}, ${c.drive}, ${c.trans.toLowerCase()} gearbox, ${c.seats} seats. Available at our ${esc(showroomOf(c).city)} showroom.</p>
    <h3>Highlights</h3>
    <ul class="feature-list">${c.features.map((f) => `<li>${icon('check', 18)}<span>${esc(f)}</span></li>`).join('')}</ul>
    ${c.region === 'gcc' ? `<div class="notice">${icon('info')}<div><b>About GCC Specs:</b> built for 50 °C Gulf summers — upgraded radiator, stronger AC compressor, sand filters and rust protection. Planning to bring it to Pakistan? Try the <a href="#/tools?tab=duty&cc=${c.cc}&usd=${Math.round(c.pkr / RATES.USD)}&age=${2026 - c.year}">Import Duty Estimator</a>.</div></div>` : ''}
  </div>`,

  specs: (c) => `<table class="spec-table">
    ${[['Make', c.make], ['Model', c.model], ['Variant', c.variant], ['Model year', c.year], ['Condition', c.cond], ['Mileage', kmText(c)], ['Body type', c.body], ['Specs / market', c.spec], ['Made in', c.origin],
      ['Engine', c.fuel === 'Electric' ? 'Electric motor(s)' : num(c.cc) + ' cc'], ['Power', c.hp + ' hp'], ['Torque', c.torque], ['Fuel', c.fuel], [c.fuel === 'Electric' ? 'Range' : 'Fuel average', avgText(c)],
      ['Transmission', c.trans], ['Drivetrain', c.drive], ['Seats', c.seats], ['Available colours', c.colors.join(', ')], ['Showroom', showroomOf(c).name]]
      .map(([k, v]) => `<tr><th scope="row">${k}</th><td>${esc(v)}</td></tr>`).join('')}
  </table>`,

  build: (c) => {
    const saved = Store.get('builds', {})[c.id] || { color: c.colors[0], pk: [] };
    return `<div class="stack">
      <h3>1. Choose colour ${c.cond === 'Used' ? '<span class="badge">Used car — colour is fixed</span>' : ''}</h3>
      <div class="swatches" role="radiogroup" aria-label="Exterior colour">
        ${c.colors.map((col, i) => `<button class="swatch" role="radio" aria-checked="${saved.color === col}" aria-label="${col}" title="${col}" data-color="${col}" style="background:${COLORS[col] || '#999'}" ${c.cond === 'Used' && i > 0 ? 'disabled style="background:' + (COLORS[col] || '#999') + ';opacity:.25;cursor:not-allowed"' : ''}></button>`).join('')}
      </div>
      <p class="small muted" id="colName" style="margin:6px 0 0">Selected: <b>${esc(saved.color)}</b></p>
      <h3 style="margin-top:20px">2. Add-on packages</h3>
      <div class="radio-cards">${PACKAGES.map((p) => `<label class="radio-card"><input type="checkbox" data-pk="${p.id}" ${saved.pk.includes(p.id) ? 'checked' : ''}><span class="grow"><b>${p.name}</b></span><b>+ ${money(p.pkr)}</b></label>`).join('')}</div>
      <div class="total-bar" aria-live="polite"><span><small class="muted">Your total</small><br><b class="price" id="buildTotal"></b></span><button class="btn btn-primary" id="saveBuild">${icon('check', 18)} Save my build</button></div>
    </div>`;
  },

  inspection: (c) => {
    const i = c.inspect;
    const bar = (l, v) => `<div class="inspect-bar"><span>${l}</span><div class="bar"><i style="width:${v * 10}%"></i></div><b>${v.toFixed(1)}</b></div>`;
    return `<div class="row" style="gap:24px;align-items:center;margin-bottom:16px">
        <div class="score-ring" style="--v:${i.score * 10}" role="img" aria-label="Overall score ${i.score} out of 10"><div>${i.score}</div></div>
        <div><h3 style="margin:0">${i.score >= 9 ? 'Excellent — like new' : i.score >= 8 ? 'Very good condition' : 'Good condition'}</h3><p class="muted small" style="margin:4px 0 0">200-point inspection by AutoVerse certified engineers · ${num(c.km)} km</p></div>
      </div>
      ${bar('Exterior & paint', i.ext)}${bar('Engine & gearbox', i.eng)}${bar('Interior & electrics', i.int)}${bar('Suspension & tyres', i.susp)}
      <div class="notice success" style="margin-top:16px">${icon('shield')}<div>No accident history · Original documents verified · ${c.region === 'gcc' ? 'Saudi/UAE agency service record' : 'Complete service record'}</div></div>`;
  },

  finance: (c) => `<div class="tool-grid" style="gap:20px">
      <div>
        ${field('fDown', 'Down payment: <b id="fDownOut"></b>', '<input type="range" id="fDown" min="20" max="80" step="5" value="30">', 'Most banks need at least 20%')}
        ${field('fMonths', 'Loan period', '<select id="fMonths"><option value="12">1 year</option><option value="24">2 years</option><option value="36">3 years</option><option value="48">4 years</option><option value="60" selected>5 years</option></select>')}
        ${field('fRate', 'Yearly markup rate (%)', '<input type="number" id="fRate" min="0" max="40" step="0.5" value="18">', 'Typical bank rate in Pakistan: 17–22% (KIBOR + spread)')}
      </div>
      <div class="panel" aria-live="polite"><small class="muted">Monthly installment</small><div class="result-big" id="fEmi"></div>
        <div class="result-rows" id="fRows"></div>
        <a class="btn btn-outline btn-sm" style="margin-top:12px" href="#/tools?tab=emi&price=${c.pkr}">Open full EMI calculator</a></div>
    </div>`,

  reviews: (c, { reviews, avg }) => `<div class="tool-grid" style="gap:24px">
      <div>
        <div class="row" style="margin-bottom:8px"><b style="font-size:2.2rem">${avg.toFixed(1)}</b><div>${stars(avg)}<div class="muted small">${reviews.length + c.reviews} reviews</div></div></div>
        ${reviews.map((r) => `<div class="review"><div class="row"><span class="avatar">${esc(r.name[0])}</span><div><b>${esc(r.name)}</b><div class="small muted">${fmtDate(r.date)}</div></div><span class="grow"></span>${stars(r.rating)}</div><p style="margin:10px 0 0">${esc(r.text)}</p></div>`).join('')}
      </div>
      <form class="card card-pad" id="revForm" novalidate>
        <h3>Write a review</h3>
        <fieldset style="border:0;padding:0;margin:0 0 12px"><legend class="small" style="font-weight:600">Your rating</legend>
          <div class="star-input">${[5, 4, 3, 2, 1].map((n) => `<input type="radio" name="rv" id="rv${n}" value="${n}"><label for="rv${n}" title="${n} star${n > 1 ? 's' : ''}">★</label>`).join('')}</div>
          <small class="field-err" id="rvErr"></small></fieldset>
        ${field('rvName', 'Your name', '<input id="rvName" data-valid="name" autocomplete="name">')}
        ${field('rvText', 'Your experience', '<textarea id="rvText" data-valid="required" maxlength="400" placeholder="What did you like or dislike?"></textarea>')}
        <button class="btn btn-primary btn-block" type="submit">Post review</button>
      </form>
    </div>`,

  bind: {
    build(root, c) {
      const total = () => {
        const extra = $$('[data-pk]:checked', root).reduce((s, x) => s + PACKAGES.find((p) => p.id === x.dataset.pk).pkr, 0);
        $('#buildTotal', root).textContent = money(c.pkr + extra);
      };
      $$('.swatch:not([disabled])', root).forEach((s) => (s.onclick = () => {
        $$('.swatch', root).forEach((x) => x.setAttribute('aria-checked', x === s));
        $('#colName', root).innerHTML = `Selected: <b>${esc(s.dataset.color)}</b>`;
      }));
      $$('[data-pk]', root).forEach((x) => (x.onchange = total));
      total();
      $('#saveBuild', root).onclick = () => {
        const b = Store.get('builds', {});
        b[c.id] = { color: $('.swatch[aria-checked="true"]', root)?.dataset.color || c.colors[0], pk: $$('[data-pk]:checked', root).map((x) => x.dataset.pk) };
        Store.set('builds', b);
        toast(`Build saved: <b>${esc(b[c.id].color)}</b> with ${b[c.id].pk.length} add-on${b[c.id].pk.length === 1 ? '' : 's'}. We’ll prepare it for your test drive.`, { action: { label: 'Book test drive', fn: () => TestDrive.open(c) } });
      };
    },
    finance(root, c) {
      const calc = () => {
        const down = +$('#fDown', root).value, n = +$('#fMonths', root).value, r = clamp(+$('#fRate', root).value || 0, 0, 40) / 1200;
        const loan = c.pkr * (1 - down / 100);
        const emi = r ? (loan * r) / (1 - Math.pow(1 + r, -n)) : loan / n;
        $('#fDownOut', root).textContent = `${down}% (${money(c.pkr * down / 100, { short: true })})`;
        $('#fEmi', root).textContent = money(emi);
        $('#fRows', root).innerHTML = [['Car price', money(c.pkr)], ['Down payment', money(c.pkr * down / 100)], ['Loan amount', money(loan)], ['Total markup paid', money(emi * n - loan)], ['Total cost of car', money(emi * n + c.pkr * down / 100)]]
          .map(([k, v]) => `<div class="line"><span class="muted">${k}</span><b>${v}</b></div>`).join('');
      };
      $$('input, select', root).forEach((x) => (x.oninput = calc));
      calc();
    },
    reviews(root, c) {
      const form = $('#revForm', root);
      liveValidate(form);
      form.onsubmit = (e) => {
        e.preventDefault();
        const r = $('input[name="rv"]:checked', form);
        $('#rvErr', form).textContent = r ? '' : 'Please choose 1 to 5 stars.';
        const ok = validateAll(form);
        if (!r || !ok) return toast('Please complete your review first.', { type: 'error' });
        const all = Store.get('reviews', {});
        all[c.id] = [{ name: $('#rvName', form).value.trim(), rating: +r.value, text: $('#rvText', form).value.trim(), date: Date.now() }, ...(all[c.id] || [])];
        Store.set('reviews', all);
        toast('Thanks! Your review is now live.');
        Router.setQuery({ tab: 'reviews' });
      };
    },
  },
};

/* ---------------- TEST DRIVE BOOKING (4-step dialog) ---------------- */
const TestDrive = {
  open(c) {
    const st = { step: 1, showroom: c.showroom, date: null, time: null, name: (Auth.user() ? Auth.user().name : ''), phone: '', license: true, note: '' };
    const closedDay = (sr, d) => (['ryd', 'dxb'].includes(sr) ? d.getDay() === 5 : sr === 'fra' ? d.getDay() === 0 || d.getDay() === 6 : d.getDay() === 0);
    const days = []; const today = new Date(); today.setHours(0, 0, 0, 0);
    for (let i = 0; i < 14; i++) { const d = new Date(today); d.setDate(d.getDate() + i); days.push(d); }
    const SLOTS = ['10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00'];
    const taken = (dateStr, t) => {
      if (Bookings.list().some((b) => b.carId === c.id && b.date === dateStr && b.time === t && b.status !== 'Cancelled')) return true;
      const h = [...(c.id + dateStr + t)].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) % 997, 7);
      return h % 4 === 0; // ~25% already booked by other customers
    };
    const isPast = (dateStr, t) => new Date(dateStr + 'T' + t) < new Date(Date.now() + 60 * 60000);
    const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

    const el = Modal.open({ title: `Book a test drive`, size: 'lg', body: '<div id="tdBody"></div>', footer: '<button class="btn btn-ghost" id="tdBack">Back</button><span class="grow"></span><button class="btn btn-primary" id="tdNext">Continue</button>' });
    const body = $('#tdBody', el), back = $('#tdBack', el), next = $('#tdNext', el);
    const steps = ['Showroom & day', 'Time', 'Your details', 'Confirm'];

    const draw = () => {
      const stepper = `<ol class="stepper">${steps.map((s, i) => `<li class="${i + 1 < st.step ? 'done' : i + 1 === st.step ? 'current' : ''}">${s}</li>`).join('')}</ol>`;
      const carLine = `<div class="row" style="margin-bottom:16px;gap:14px"><span style="width:110px;height:68px;border-radius:10px;overflow:hidden">${Img.tag(c.img, c.must, 0, '', carName(c))}</span><div><b>${esc(carName(c))}</b><div class="muted small">${esc(c.variant)}</div></div></div>`;
      let html = '';
      if (st.step === 1) {
        html = `${field('tdSr', 'Showroom', `<select id="tdSr">${SHOWROOMS.map((s) => `<option value="${s.id}" ${s.id === st.showroom ? 'selected' : ''}>${s.name} — ${s.city}${s.id === c.showroom ? ' (car is here)' : ' (car will be transferred, +3 days)'}</option>`).join('')}</select>`)}
          <p class="small" style="font-weight:600;margin:4px 0 8px">Choose a day</p>
          <div class="date-strip" role="group" aria-label="Choose a day">${days.map((d, i) => {
            const ds = iso(d), closed = closedDay(st.showroom, d) || (st.showroom !== c.showroom && i < 3);
            return `<button class="date-btn" data-date="${ds}" aria-pressed="${st.date === ds}" ${closed ? 'disabled title="Closed or not available"' : ''}><small>${d.toLocaleDateString('en-GB', { weekday: 'short' })}</small><b>${d.getDate()}</b><small>${d.toLocaleDateString('en-GB', { month: 'short' })}</small></button>`;
          }).join('')}</div>
          <p class="small muted" style="margin-top:8px">Crossed-out days are closed (${['ryd', 'dxb'].includes(st.showroom) ? 'Fridays' : st.showroom === 'fra' ? 'weekends' : 'Sundays'}) or too soon for a transfer.</p>`;
      } else if (st.step === 2) {
        html = `<p style="margin-top:0"><b>${fmtDate(st.date)}</b> at ${esc(SHOWROOMS.find((s) => s.id === st.showroom).name)}</p>
          <div class="slot-grid" role="group" aria-label="Choose a time">${SLOTS.map((t) => { const dis = taken(st.date, t) || isPast(st.date, t); return `<button class="slot-btn" data-time="${t}" aria-pressed="${st.time === t}" ${dis ? 'disabled aria-label="' + t + ' not available"' : ''}>${t}</button>`; }).join('')}</div>
          <p class="small muted" style="margin-top:10px">Each test drive takes about 30 minutes. Crossed-out times are already booked.</p>`;
      } else if (st.step === 3) {
        html = `<form id="tdForm" novalidate><div class="form-grid">
          ${field('tdName', 'Full name', `<input id="tdName" data-valid="name" autocomplete="name" value="${esc(st.name)}">`)}
          ${field('tdPhone', 'Mobile number', `<input id="tdPhone" type="tel" data-valid="phone" autocomplete="tel" placeholder="0300-1234567" value="${esc(st.phone)}">`, 'We’ll send an SMS reminder 2 hours before')}
          <div class="field full"><label class="switch"><input type="checkbox" id="tdLic" ${st.license ? 'checked' : ''}> I have a valid driving licence</label><small class="hint">Without a licence our staff will drive and you can ride along.</small></div>
          ${field('tdNote', 'Anything we should know? (optional)', `<textarea id="tdNote" maxlength="200" placeholder="e.g. I want to check the boot space for a wheelchair">${esc(st.note)}</textarea>`)}
          </div></form>`;
      } else if (st.step === 4) {
        const sr = SHOWROOMS.find((s) => s.id === st.showroom);
        html = `<div class="panel"><table class="spec-table">
          <tr><th>Car</th><td>${esc(carName(c))} — ${esc(c.variant)}</td></tr>
          <tr><th>Showroom</th><td>${esc(sr.name)}<br><span class="small muted">${esc(sr.address)}</span> <button class="link-btn small" data-goto="1">Change</button></td></tr>
          <tr><th>Date & time</th><td>${fmtDate(st.date)} at ${st.time} <button class="link-btn small" data-goto="2">Change</button></td></tr>
          <tr><th>Name</th><td>${esc(st.name)} <button class="link-btn small" data-goto="3">Change</button></td></tr>
          <tr><th>Mobile</th><td>${esc(st.phone)}</td></tr>
          <tr><th>Driving licence</th><td>${st.license ? 'Yes — you will drive' : 'No — staff will drive'}</td></tr></table></div>
          <p class="small muted" style="margin-top:12px">Free of charge. You can cancel or change this booking anytime from <b>My bookings</b>.</p>`;
      } else {
        html = `<div class="success-box"><div class="success-icon">${icon('check', 44)}</div><h2>Test drive booked!</h2>
          <p class="muted">Booking code <b style="color:var(--text)">${st.code}</b><br>${fmtDate(st.date)} at ${st.time} · ${esc(SHOWROOMS.find((s) => s.id === st.showroom).name)}</p>
          <div class="row" style="justify-content:center"><button class="btn btn-outline" id="tdIcs">${icon('download', 17)} Add to calendar</button><a class="btn btn-primary" href="#/bookings">View my bookings</a></div></div>`;
      }
      body.innerHTML = (st.step <= 4 ? stepper + carLine : '') + html;
      Img.hydrate(body);
      back.classList.toggle('hide', st.step === 1 || st.step === 5);
      next.textContent = st.step === 4 ? 'Confirm booking' : st.step === 5 ? 'Done' : 'Continue';
      next.disabled = (st.step === 1 && !st.date) || (st.step === 2 && !st.time);
      // wiring
      const sr = $('#tdSr', body);
      if (sr) sr.onchange = () => { st.showroom = sr.value; st.date = null; st.time = null; draw(); };
      $$('[data-date]', body).forEach((b) => (b.onclick = () => { st.date = b.dataset.date; st.time = null; draw(); $(`[data-date="${st.date}"]`, body)?.focus(); }));
      $$('[data-time]', body).forEach((b) => (b.onclick = () => { st.time = b.dataset.time; draw(); $(`[data-time="${st.time}"]`, body)?.focus(); }));
      $$('[data-goto]', body).forEach((b) => (b.onclick = () => { st.step = +b.dataset.goto; draw(); }));
      const f = $('#tdForm', body); if (f) { liveValidate(f); f.onsubmit = (e) => { e.preventDefault(); next.click(); }; setTimeout(() => $('#tdName', body).focus(), 50); }
      const ics = $('#tdIcs', body);
      if (ics) ics.onclick = () => {
        const s = SHOWROOMS.find((x) => x.id === st.showroom);
        const dt = st.date.replace(/-/g, '') + 'T' + st.time.replace(':', '') + '00';
        const end = st.date.replace(/-/g, '') + 'T' + String(+st.time.slice(0, 2)).padStart(2, '0') + '3000';
        downloadFile(`AutoVerse-test-drive-${st.code}.ics`, `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//AutoVerse//EN\r\nBEGIN:VEVENT\r\nUID:${st.code}@autoverse\r\nDTSTART:${dt}\r\nDTEND:${end}\r\nSUMMARY:Test drive — ${carName(c)}\r\nLOCATION:${s.address}\r\nDESCRIPTION:Booking ${st.code}. Bring your CNIC and driving licence.\r\nEND:VEVENT\r\nEND:VCALENDAR`, 'text/calendar');
        toast('Calendar file downloaded — open it to add the reminder');
      };
    };
    back.onclick = () => { st.step = Math.max(1, st.step - 1); draw(); };
    next.onclick = () => {
      if (st.step === 3) {
        const f = $('#tdForm', body);
        if (!validateAll(f)) return;
        st.name = $('#tdName', body).value.trim(); st.phone = $('#tdPhone', body).value.trim(); st.license = $('#tdLic', body).checked; st.note = $('#tdNote', body).value.trim();
      }
      if (st.step === 4) {
        st.code = uid('TD');
        Bookings.save([{ id: st.code, carId: c.id, showroom: st.showroom, date: st.date, time: st.time, name: st.name, phone: st.phone, license: st.license, note: st.note, status: 'Confirmed', created: Date.now() }, ...Bookings.list()]);
      }
      if (st.step === 5) return Modal.close();
      st.step++; draw();
    };
    draw();
  },
};

/* ---------------- COMPARE ---------------- */
Pages.compare = () => {
  const ids = Compare.get();
  const cars = ids.map((id) => DB.car(id));
  const opts = Object.entries(REGIONS).map(([k, r]) => `<optgroup label="${r.label}">${DB.cars.filter((c) => c.region === k && !ids.includes(c.id)).map((c) => `<option value="${c.id}">${esc(carName(c))} — ${esc(c.variant)}</option>`).join('')}</optgroup>`).join('');
  const rows = [
    ['Price', (c) => c.pkr, (c) => money(c.pkr), 'min'],
    ['Model year', (c) => c.year, (c) => c.year, 'max'],
    ['Condition', (c) => c.cond, (c) => c.cond],
    ['Mileage', (c) => c.km, (c) => kmText(c), 'min'],
    ['Power', (c) => c.hp, (c) => c.hp + ' hp', 'max'],
    ['Torque', (c) => parseInt(c.torque), (c) => c.torque, 'max'],
    ['Engine', (c) => c.cc, (c) => (c.fuel === 'Electric' ? 'Electric' : num(c.cc) + ' cc')],
    ['Fuel average / range', (c) => (c.fuel === 'Electric' ? 99 : c.kmpl), (c) => avgText(c), 'max'],
    ['Fuel type', (c) => c.fuel, (c) => c.fuel],
    ['Seats', (c) => c.seats, (c) => c.seats, 'max'],
    ['Body type', (c) => c.body, (c) => c.body],
    ['Gearbox', (c) => c.trans, (c) => c.trans],
    ['Drivetrain', (c) => c.drive, (c) => c.drive],
    ['Specs / market', (c) => c.spec, (c) => c.spec],
    ['Inspection score', (c) => (c.inspect ? c.inspect.score : null), (c) => (c.inspect ? c.inspect.score + ' / 10' : 'New car'), 'max'],
    ['Customer rating', (c) => c.rating, (c) => c.rating.toFixed(1) + ' ★', 'max'],
    ['Showroom', (c) => c.showroom, (c) => showroomOf(c).city],
  ];
  const main = render(`
  <div class="container">
    ${breadcrumbs([['Home', '#/'], ['Compare cars']])}
    <div class="page-head row between"><div><h1>Compare cars</h1><p class="muted" style="margin:0">Side by side — the better value in each row is highlighted in green.</p></div>
      ${cars.length ? `<div class="row"><label class="switch"><input type="checkbox" id="diffOnly"> Only show differences</label><button class="btn btn-outline btn-sm" onclick="window.print()">${icon('download', 16)} Print / PDF</button><button class="btn btn-ghost btn-sm" id="cmpClear">${icon('trash', 16)} Clear</button></div>` : ''}</div>
    ${!cars.length ? emptyState('compare', 'Nothing to compare yet', 'Tick “Compare” on up to 3 cars in the showroom, or pick them below.', `<div style="max-width:420px;margin:0 auto"><label class="sr-only" for="cmpAdd0">Add a car</label><select id="cmpAdd0" data-add-cmp><option value="">+ Choose a car to compare</option>${opts}</select></div>`) : `
    <div class="cmp-wrap"><table class="cmp" id="cmpTable">
      <thead><tr><th></th>${cars.map((c) => `<th class="cmp-car"><a href="#/car/${c.id}" style="display:block">${Img.tag(c.img, c.must, 0, '', carName(c))}</a><a href="#/car/${c.id}"><b>${esc(carName(c))}</b></a><div class="muted small">${esc(c.variant)}</div><button class="link-btn small" data-rm-cmp="${c.id}" style="color:var(--danger);margin-top:6px">${icon('x', 14)} Remove</button></th>`).join('')}
        ${cars.length < 3 ? `<th style="min-width:220px;vertical-align:middle"><label class="sr-only" for="cmpAdd">Add a car</label><select id="cmpAdd" data-add-cmp><option value="">+ Add a car</option>${opts}</select></th>` : ''}</tr></thead>
      <tbody>${rows.map(([label, val, show, best]) => {
        const vals = cars.map(val);
        const same = vals.every((v) => v === vals[0]);
        let bestV = null;
        const numeric = vals.filter((v) => typeof v === 'number');
        if (best && cars.length > 1 && numeric.length > 1 && !same) bestV = best === 'min' ? Math.min(...numeric) : Math.max(...numeric);
        return `<tr class="${same && cars.length > 1 ? 'same' : ''}"><th scope="row">${label}</th>${cars.map((c, i) => `<td class="${bestV != null && vals[i] === bestV ? 'best' : ''}">${esc(show(c))}</td>`).join('')}${cars.length < 3 ? '<td></td>' : ''}</tr>`;
      }).join('')}
      <tr><th scope="row"></th>${cars.map((c) => `<td><button class="btn btn-primary btn-sm" data-td="${c.id}">Book test drive</button></td>`).join('')}${cars.length < 3 ? '<td></td>' : ''}</tr>
      </tbody></table></div>`}
  </div>`, 'Compare');
  const table = $('#cmpTable', main);
  if (table) table.classList.add('show-all');
  const d = $('#diffOnly', main);
  if (d) d.onchange = () => table.classList.toggle('show-all', !d.checked);
  $$('[data-add-cmp]', main).forEach((s) => (s.onchange = () => { if (s.value) { Compare.toggle(s.value); Pages.compare(); } }));
  $$('[data-rm-cmp]', main).forEach((b) => (b.onclick = () => {
    const id = b.dataset.rmCmp; Compare.toggle(id); Pages.compare();
    toast(`Removed ${esc(carName(DB.car(id)))} from compare`, { type: 'info', undo: () => { Compare.toggle(id); Pages.compare(); } });
  }));
  $$('[data-td]', main).forEach((b) => (b.onclick = () => TestDrive.open(DB.car(b.dataset.td))));
  const cl = $('#cmpClear', main);
  if (cl) cl.onclick = () => { Compare.clear(); Pages.compare(); };
};

/* ---------------- SHOWROOMS MAP ---------------- */
Pages.showrooms = (p, q) => {
  const main = render(`
  <div class="container">
    ${breadcrumbs([['Home', '#/'], ['Showrooms']])}
    <div class="page-head"><h1>Our showrooms</h1><p class="muted">3 showrooms in Pakistan and 3 international hubs. Click a showroom to see it on the map.</p></div>
    <div class="tool-grid" style="grid-template-columns:1fr 1.5fr">
      <div class="stack" id="srList">
        ${SHOWROOMS.map((s) => `<div class="card showroom-card ${q.s === s.id ? 'active' : ''}" data-sr="${s.id}" tabindex="0" role="button" aria-label="Show ${esc(s.name)} on map">
          <div class="row between"><b>${esc(s.name)}</b><span class="badge">${DB.cars.filter((c) => c.showroom === s.id).length} cars</span></div>
          <div class="small muted">${esc(s.address)}</div>
          <div class="small" style="margin-top:6px">${icon('clock', 14)} ${esc(s.hours)} · ${icon('phone', 14)} ${esc(s.phone)}</div>
          <div class="row" style="margin-top:10px;gap:8px"><a class="btn btn-outline btn-sm" href="#/cars?showroom=${s.id}">See cars here</a><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}">${icon('map', 15)} Directions</a></div>
        </div>`).join('')}
      </div>
      <div><div class="map-box" id="map" role="region" aria-label="Map of showrooms"></div></div>
    </div>
  </div>`, 'Showrooms');
  if (!window.L) { $('#map', main).innerHTML = '<div class="empty" style="height:100%;border:0"><p>The map needs an internet connection.</p></div>'; return; }
  const map = L.map($('#map', main), { scrollWheelZoom: false }).setView([28, 55], 4);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 18 }).addTo(map);
  const markers = {};
  SHOWROOMS.forEach((s) => (markers[s.id] = L.marker([s.lat, s.lng]).addTo(map).bindPopup(`<b>${esc(s.name)}</b><br>${esc(s.address)}<br><a href="#/cars?showroom=${s.id}">See cars here →</a>`)));
  const focus = (id) => {
    const s = SHOWROOMS.find((x) => x.id === id);
    map.flyTo([s.lat, s.lng], 13, { duration: settings().motion ? 0 : 1 });
    markers[id].openPopup();
    $$('[data-sr]', main).forEach((c) => c.classList.toggle('active', c.dataset.sr === id));
  };
  $$('[data-sr]', main).forEach((c) => {
    c.onclick = (e) => { if (!e.target.closest('a')) focus(c.dataset.sr); };
    c.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focus(c.dataset.sr); } };
  });
  if (q.s && markers[q.s]) setTimeout(() => focus(q.s), 300);
};
