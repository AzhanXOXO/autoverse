/* =========================================================
   AutoVerse — Spare parts: store, part detail, cart, checkout
   ========================================================= */

const PART_SORTS = {
  relevance: ['Best match', (a, b) => b.rating * Math.log(b.reviews + 2) - a.rating * Math.log(a.reviews + 2)],
  priceAsc: ['Price: low to high', (a, b) => a.pkr - b.pkr],
  priceDesc: ['Price: high to low', (a, b) => b.pkr - a.pkr],
  rating: ['Top rated', (a, b) => b.rating - a.rating],
  popular: ['Most reviewed', (a, b) => b.reviews - a.reviews],
};

Pages.parts = (params, q) => {
  const focusId = document.activeElement && document.activeElement.id;
  const caret = document.activeElement && document.activeElement.selectionStart;
  const g = Garage.active();
  const fitOn = q.fit === '1' && g;
  const term = (q.q || '').toLowerCase().trim();
  const brands = listOf(q.brand), types = listOf(q.type);
  const sort = PART_SORTS[q.sort] ? q.sort : 'relevance';
  const per = +q.per || 12;
  const base = DB.parts.filter((p) =>
    (!term || [p.name, p.brand, p.partNo, p.desc, PART_CATEGORIES.find((c) => c.id === p.cat)?.name].join(' ').toLowerCase().includes(term)) &&
    (!fitOn || ['yes', 'uni'].includes(fitStatus(p, g))) &&
    (!q.stock || p.stock > 0) &&
    (!q.max || p.pkr <= +q.max));
  const results = base.filter((p) => (!q.cat || p.cat === q.cat) && (!brands.length || brands.includes(p.brand)) && (!types.length || types.includes(p.type))).sort(PART_SORTS[sort][1]);
  // when fitting is on, show exact-fit parts before universal ones
  if (fitOn && sort === 'relevance') results.sort((a, b) => (fitStatus(b, g) === 'yes') - (fitStatus(a, g) === 'yes'));
  const pg = paginate(results, +q.page || 1, per);
  const brandCounts = {}; base.filter((p) => !q.cat || p.cat === q.cat).forEach((p) => (brandCounts[p.brand] = (brandCounts[p.brand] || 0) + 1));
  const topBrands = Object.entries(brandCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const cat = PART_CATEGORIES.find((c) => c.id === q.cat);
  const set = (o) => Router.setQuery({ ...o, page: o.page || '' });

  const main = render(`
  <div class="container">
    ${breadcrumbs([['Home', '#/'], ['Spare parts', '#/parts'], ...(cat ? [[cat.name]] : [])])}
    <div class="page-head"><h1>${cat ? cat.name : 'Spare parts store'}</h1><p class="muted" style="margin:0">${cat ? cat.desc : `${DB.parts.length} genuine, OEM and aftermarket parts — delivered across Pakistan.`}</p></div>
    ${q.smart ? SmartSearch.bannerHTML(q.smart, 'parts') : ''}

    <div class="fit-bar" id="partsFit">
      <h2>${icon('garage')} My car<small>${g ? 'Change the car to re-check fitment' : 'Select your car to see what fits'}</small></h2>
      ${fitSelectsHTML('p', g || {})}
      <button class="btn btn-primary" id="pFitGo">${g ? 'Update' : 'Find parts'}</button>
    </div>
    ${g ? `<div class="fit-banner" role="status">${icon('check', 20)} <span>${fitOn ? 'Showing only parts that fit' : 'Fitment checked for'} your <b>${esc(g.year + ' ' + g.make + ' ' + g.model)}</b></span>
      <span class="grow"></span>
      <label class="switch" style="color:var(--text)"><input type="checkbox" id="fitOnly" ${fitOn ? 'checked' : ''}> Only show parts that fit</label>
      <a class="btn btn-ghost btn-sm" href="#/garage">My Garage</a></div>` : `<div class="notice" style="margin:16px 0">${icon('info')}<div>Tip: select your car above. Every part will then show <span class="fit-tag fit-yes">✓ Fits</span> or <span class="fit-tag fit-no">✗ Doesn’t fit</span> so you never order the wrong part.</div></div>`}

    <div class="scroll-x" style="grid-auto-columns:minmax(200px,1fr);margin:18px 0 8px" role="group" aria-label="Categories">
      <button class="cat-tile" data-cat="" aria-pressed="${!q.cat}"><span class="ci">${icon('grid', 22)}</span><span><b>All parts</b><small>${base.length} items</small></span></button>
      ${PART_CATEGORIES.map((c) => `<button class="cat-tile" data-cat="${c.id}" aria-pressed="${q.cat === c.id}"><span class="ci">${icon(c.icon, 22)}</span><span><b>${c.name}</b><small>${base.filter((p) => p.cat === c.id).length} items</small></span></button>`).join('')}
    </div>

    <div class="listing" style="margin-top:18px">
      <aside class="filters" id="filters" aria-label="Filters">
        <h3>Filters ${q.brand || q.type || q.stock || q.max || q.q ? '<button class="link-btn small" data-clear>Clear all</button>' : ''}<button class="icon-btn filter-close filter-toggle" aria-label="Close filters">${icon('x')}</button></h3>
        <div class="f-group"><label class="f-title" for="pq">Search</label><div class="input-icon">${icon('search', 18)}<input id="pq" type="search" placeholder="Name, brand or part no." value="${esc(q.q || '')}"></div></div>
        <details class="f-group" open><summary>Part type ${icon('chevronD', 16)}</summary>
          ${['Genuine', 'OEM', 'Aftermarket'].map((t) => `<label class="check"><input type="checkbox" data-multi="type" value="${t}" ${types.includes(t) ? 'checked' : ''}> ${t} <span class="n" title="${t === 'Genuine' ? 'Made by the car maker' : t === 'OEM' ? 'Same factory supplier' : 'Other brands'}">${icon('info', 14)}</span></label>`).join('')}</details>
        <details class="f-group" open><summary>Brand ${icon('chevronD', 16)}</summary>
          ${topBrands.map(([b, n]) => `<label class="check"><input type="checkbox" data-multi="brand" value="${esc(b)}" ${brands.includes(b) ? 'checked' : ''}> ${esc(b)} <span class="n">${n}</span></label>`).join('')}</details>
        <details class="f-group" open><summary>Budget ${icon('chevronD', 16)}</summary>
          <label class="sr-only" for="pmax">Maximum price</label>
          <select id="pmax"><option value="">Any price</option>${[2500, 5000, 10000, 25000, 50000, 100000].map((v) => `<option value="${v}" ${+q.max === v ? 'selected' : ''}>Under ${money(v)}</option>`).join('')}</select></details>
        <div class="f-group"><label class="switch"><input type="checkbox" id="pstock" ${q.stock ? 'checked' : ''}> In stock only</label></div>
      </aside>
      <section aria-label="Results">
        <div class="toolbar">
          <button class="btn btn-outline btn-sm filter-toggle" id="openFilters">${icon('filter', 16)} Filters</button>
          <span class="count" aria-live="polite">${results.length} ${results.length === 1 ? 'part' : 'parts'}</span>
          <span class="grow"></span>
          <label class="sr-only" for="psort">Sort by</label>
          <select id="psort" style="width:auto">${Object.entries(PART_SORTS).map(([k, [l]]) => `<option value="${k}" ${k === sort ? 'selected' : ''}>${l}</option>`).join('')}</select>
        </div>
        ${results.length ? `<div class="grid grid-3">${pg.slice.map(partCard).join('')}</div>${pagerHTML(pg, per, [12, 24, 48])}`
          : emptyState('box', 'No parts found', fitOn ? `We couldn’t find matching parts for your ${esc(g.model)}. Turn off “Only show parts that fit” or clear filters.` : 'Try a different word or remove some filters.', '<button class="btn btn-primary" data-clear>Clear filters</button>')}
      </section>
    </div>
  </div>`, cat ? cat.name : 'Spare parts');

  bindFitSelects(main, 'p');
  $('#pFitGo', main).onclick = () => applyFitSelection(main, 'p');
  const fo = $('#fitOnly', main); if (fo) fo.onchange = () => set({ fit: fo.checked ? '1' : '' });
  $$('[data-cat]', main).forEach((b) => (b.onclick = () => set({ cat: b.dataset.cat })));
  const pq = $('#pq', main); pq.oninput = debounce(() => set({ q: pq.value.trim() }), 300);
  $$('[data-multi]', main).forEach((cb) => (cb.onchange = () => set({ [cb.dataset.multi]: $$(`[data-multi="${cb.dataset.multi}"]:checked`, main).map((x) => x.value).join(',') })));
  $('#pmax', main).onchange = (e) => set({ max: e.target.value });
  $('#pstock', main).onchange = (e) => set({ stock: e.target.checked ? '1' : '' });
  $('#psort', main).onchange = (e) => set({ sort: e.target.value === 'relevance' ? '' : e.target.value });
  $$('[data-clear]', main).forEach((b) => (b.onclick = () => Router.go('/parts' + qs({ fit: q.fit, cat: q.cat }))));
  bindPager(main, (p) => Router.setQuery({ page: p > 1 ? p : '' }), (n) => Router.setQuery({ per: n === 12 ? '' : n, page: '' }));
  const filters = $('#filters', main);
  $('#openFilters', main).onclick = () => { filters.classList.add('show'); $('#drawerBackdrop').classList.add('show'); };
  $('.filter-close', main).onclick = () => { filters.classList.remove('show'); $('#drawerBackdrop').classList.remove('show'); };
  if (focusId && $('#' + focusId, main)) { const el = $('#' + focusId, main); el.focus(); if (caret != null && el.setSelectionRange) try { el.setSelectionRange(caret, caret); } catch {} }
};

/* ---------------- PART DETAIL ---------------- */
Pages.part = ({ id }) => {
  const p = DB.part(id);
  if (!p) return Pages.notFound();
  const g = Garage.active();
  const st = fitStatus(p, g);
  const cat = PART_CATEGORIES.find((c) => c.id === p.cat);
  const related = DB.parts.filter((x) => x.id !== p.id && (x.cat === p.cat || x.fits.some((f) => p.fits.includes(f)))).sort((a, b) => (fitStatus(b, g) === 'yes') - (fitStatus(a, g) === 'yes')).slice(0, 4);
  const main = render(`
  <div class="container">
    ${breadcrumbs([['Home', '#/'], ['Spare parts', '#/parts'], [cat.name, '#/parts?cat=' + cat.id], [p.name]])}
    <div class="detail">
      <div class="detail-main">
        <div class="gallery-main" style="aspect-ratio:4/3">${Img.tag(p.img, '', 0, '', p.name)}</div>
        <div class="thumbs" style="grid-template-columns:repeat(4,1fr)">${[1, 2, 3, 4].map((i) => `<span style="aspect-ratio:4/3;border-radius:10px;overflow:hidden">${Img.tag(p.img, '', i, '', p.name + ' photo')}</span>`).join('')}</div>
        <h2 style="margin-top:28px">Description</h2>
        <p>${esc(p.desc)}</p>
        <h3>Compatible vehicles</h3>
        <ul class="feature-list">${fitsList(p).map((t) => `<li>${icon('car', 18)}<span>${esc(t)}</span></li>`).join('')}</ul>
        <h3 style="margin-top:22px">Specifications</h3>
        <table class="spec-table">${[['Brand', p.brand], ['Part number', p.partNo], ['Type', p.type], ['Category', cat.name], ['Warranty', p.type === 'Genuine' ? '12 months manufacturer warranty' : p.type === 'OEM' ? '6 months warranty' : '7-day replacement'], ['Returns', '7-day easy return if unused']].map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</table>
      </div>
      <aside class="buy-box card card-pad">
        <span class="badge ${p.type === 'Genuine' ? 'badge-dark' : p.type === 'OEM' ? 'badge-used' : ''}">${p.type}</span>
        <h1 style="font-size:1.6rem;margin:10px 0 4px">${esc(p.name)}</h1>
        <div class="pn muted small">${esc(p.brand)} · Part #${esc(p.partNo)}</div>
        <div style="margin:8px 0">${stars(p.rating, p.reviews)}</div>
        <div class="price" style="margin-top:8px">${money(p.pkr)}</div>
        <div>${stockText(p.stock)}</div>
        <div style="margin:16px 0">
          ${st === 'yes' ? `<div class="notice success">${icon('check')}<div><b>Fits your ${esc(g.year + ' ' + g.make + ' ' + g.model)}</b><br><span class="small">Guaranteed fitment or free return.</span></div></div>`
            : st === 'no' ? `<div class="notice danger">${icon('alert')}<div><b>Does not fit your ${esc(g.year + ' ' + g.make + ' ' + g.model)}</b><br><span class="small">See the compatible vehicles list, or <a href="#/parts?fit=1">browse parts that fit</a>.</span></div></div>`
            : st === 'uni' ? `<div class="notice">${icon('check')}<div><b>Universal part</b><br><span class="small">Works with almost every car.</span></div></div>`
            : `<div class="notice warn">${icon('info')}<div><b>Will this fit my car?</b><br><span class="small"><a href="#/garage">Add your car to My Garage</a> and we’ll check for you.</span></div></div>`}
        </div>
        <div class="row">
          <div class="qty" role="group" aria-label="Quantity">
            <button id="qMinus" aria-label="Decrease quantity">${icon('minus', 16)}</button>
            <label class="sr-only" for="qVal">Quantity</label><input id="qVal" type="number" value="1" min="1" max="${p.stock}">
            <button id="qPlus" aria-label="Increase quantity">${icon('plus', 16)}</button>
          </div>
          <button class="btn btn-primary grow" id="addCart" ${p.stock <= 0 ? 'disabled' : ''}>${icon('cart', 18)} Add to cart</button>
        </div>
        <button class="btn btn-outline btn-block" id="buyNow" style="margin-top:10px" ${p.stock <= 0 ? 'disabled' : ''}>Buy now</button>
        <button class="btn btn-ghost btn-block" id="favPart" aria-pressed="${Wish.has('parts', p.id)}" style="margin-top:6px">${icon('heart', 17)} <span>${Wish.has('parts', p.id) ? 'Saved to wishlist' : 'Save for later'}</span></button>
        <div class="small muted" style="margin-top:14px;display:grid;gap:6px">
          <span>${icon('truck', 15)} Delivery in 1–4 days · free over Rs 20,000</span>
          <span>${icon('refresh', 15)} 7-day easy returns</span>
          <span>${icon('shield', 15)} Cash on delivery available</span>
        </div>
      </aside>
    </div>
    ${related.length ? `<section class="section"><div class="section-head"><div><h2>Customers also bought</h2></div></div><div class="grid grid-4">${related.map(partCard).join('')}</div></section>` : ''}
  </div>`, p.name);

  const qv = $('#qVal', main);
  const sync = () => { const v = clamp(parseInt(qv.value) || 1, 1, Math.max(1, p.stock)); qv.value = v; $('#qMinus', main).disabled = v <= 1; $('#qPlus', main).disabled = v >= p.stock; };
  $('#qMinus', main).onclick = () => { qv.value = +qv.value - 1; sync(); };
  $('#qPlus', main).onclick = () => { qv.value = +qv.value + 1; sync(); };
  qv.onchange = sync; sync();
  const guard = async () => {
    if (st !== 'no') return true;
    return confirmDialog({ title: 'This part may not fit', message: `<b>${esc(p.name)}</b> is not listed for your ${esc(g.year + ' ' + g.make + ' ' + g.model)}. Add it to the cart anyway?`, confirm: 'Add anyway' });
  };
  $('#addCart', main).onclick = async () => { if (await guard()) Cart.add(p.id, +qv.value); };
  $('#buyNow', main).onclick = async () => { if (await guard()) { Cart.add(p.id, +qv.value); Router.go('/cart'); } };
  $('#favPart', main).onclick = (e) => { const on = Wish.toggle('parts', p.id); e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.querySelector('span').textContent = on ? 'Saved to wishlist' : 'Save for later'; };
};

/* ---------------- CART ---------------- */
Pages.cart = () => {
  const lines = Cart.lines();
  const promo = Store.get('promo', '');
  const t = Cart.totals(promo);
  const g = Garage.active();
  const misfits = g ? lines.filter((l) => fitStatus(l.part, g) === 'no') : [];
  const toFree = 20000 - (t.sub - t.discount);
  const main = render(`
  <div class="container">
    ${breadcrumbs([['Home', '#/'], ['Cart']])}
    <div class="page-head"><h1>Your cart</h1><p class="muted" style="margin:0">${lines.length ? `${Cart.count()} item${Cart.count() === 1 ? '' : 's'}` : ''}</p></div>
    ${!lines.length ? emptyState('cart', 'Your cart is empty', 'Find parts that fit your car — filters, oil, brakes and more.', '<a class="btn btn-primary" href="#/parts">Shop spare parts</a>') : `
    <div class="cart-layout">
      <div>
        ${misfits.length ? `<div class="notice danger" style="margin-bottom:12px">${icon('alert')}<div><b>${misfits.length} item${misfits.length > 1 ? 's' : ''} may not fit your ${esc(g.year + ' ' + g.make + ' ' + g.model)}:</b> ${misfits.map((l) => esc(l.part.name)).join(', ')}. Please double-check before ordering.</div></div>` : ''}
        <div class="card card-pad" style="padding-top:4px;padding-bottom:4px">
        ${lines.map((l) => `<div class="cart-item">
          <a href="#/part/${l.id}">${Img.tag(l.part.img, '', 0, '', l.part.name)}</a>
          <div><a href="#/part/${l.id}" style="color:var(--text);font-weight:700">${esc(l.part.name)}</a>
            <div class="pn small muted">${esc(l.part.brand)} · #${esc(l.part.partNo)}</div>
            <div style="margin-top:4px">${fitTag(l.part, g)}</div>
            <div class="row" style="margin-top:10px">
              <div class="qty" role="group" aria-label="Quantity for ${esc(l.part.name)}">
                <button data-dec="${l.id}" ${l.qty <= 1 ? 'disabled' : ''} aria-label="Decrease">${icon('minus', 15)}</button>
                <input type="number" value="${l.qty}" min="1" max="${l.part.stock}" data-qty="${l.id}" aria-label="Quantity">
                <button data-inc="${l.id}" ${l.qty >= l.part.stock ? 'disabled' : ''} aria-label="Increase">${icon('plus', 15)}</button>
              </div>
              <button class="btn btn-ghost btn-sm" data-remove="${l.id}">${icon('trash', 15)} Remove</button>
              <button class="btn btn-ghost btn-sm" data-later="${l.id}">${icon('heart', 15)} Save for later</button>
            </div></div>
          <div style="text-align:right"><b>${money(l.part.pkr * l.qty)}</b>${l.qty > 1 ? `<div class="small muted">${money(l.part.pkr)} each</div>` : ''}</div>
        </div>`).join('')}
        </div>
        <a href="#/parts" class="btn btn-ghost" style="margin-top:12px">${icon('chevronL', 16)} Continue shopping</a>
      </div>
      <aside class="summary card card-pad">
        <h3>Order summary</h3>
        ${toFree > 0 ? `<div class="small" style="margin-bottom:12px">Add <b>${money(toFree)}</b> more for <b>free delivery</b><div class="bar" style="margin-top:6px"><i style="width:${clamp(((t.sub - t.discount) / 20000) * 100, 0, 100)}%"></i></div></div>` : `<div class="notice success small" style="margin-bottom:12px">${icon('truck')} You get free delivery!</div>`}
        <div class="line"><span>Subtotal</span><span>${money(t.sub)}</span></div>
        ${t.discount ? `<div class="line" style="color:var(--success)"><span>Promo ${esc(promo)}</span><span>− ${money(t.discount)}</span></div>` : ''}
        <div class="line"><span>Delivery</span><span>${t.delivery ? money(t.delivery) : 'Free'}</span></div>
        <div class="line total"><span>Total</span><span>${money(t.total)}</span></div>
        <form id="promoForm" class="row" style="margin:14px 0 4px;gap:8px;flex-wrap:nowrap" novalidate>
          <label class="sr-only" for="promoIn">Promo code</label>
          <input id="promoIn" placeholder="Promo code" value="${esc(promo)}" style="text-transform:uppercase" ${promo ? 'disabled' : ''}>
          ${promo ? '<button class="btn btn-outline" type="button" id="promoRm">Remove</button>' : '<button class="btn btn-outline" type="submit">Apply</button>'}
        </form>
        <small class="field-err" id="promoErr"></small>
        ${promo ? `<small class="muted">${PROMOS[promo].label} applied ✓</small>` : '<small class="muted">Hint: try AUTO10</small>'}
        <a class="btn btn-primary btn-lg btn-block" href="#/checkout" style="margin-top:16px">Checkout ${icon('chevron', 18)}</a>
        <p class="tiny muted" style="text-align:center;margin:10px 0 0">${icon('lock', 13)} Cash on delivery · JazzCash · Easypaisa · Bank transfer</p>
      </aside>
    </div>`}
  </div>`, 'Cart');

  $$('[data-dec]', main).forEach((b) => (b.onclick = () => { const l = lines.find((x) => x.id === b.dataset.dec); Cart.setQty(l.id, l.qty - 1); Pages.cart(); }));
  $$('[data-inc]', main).forEach((b) => (b.onclick = () => { const l = lines.find((x) => x.id === b.dataset.inc); Cart.setQty(l.id, l.qty + 1); Pages.cart(); }));
  $$('[data-qty]', main).forEach((i) => (i.onchange = () => { Cart.setQty(i.dataset.qty, parseInt(i.value) || 1); Pages.cart(); }));
  $$('[data-remove]', main).forEach((b) => (b.onclick = () => { Cart.remove(b.dataset.remove); Pages.cart(); }));
  $$('[data-later]', main).forEach((b) => (b.onclick = () => {
    const id = b.dataset.later;
    const before = Cart.items();
    if (!Wish.has('parts', id)) { const w = Wish.get(); w.parts.push(id); Store.set('wish', w); }
    Store.set('cart', before.filter((i) => i.id !== id));
    Pages.cart();
    toast('Moved to your wishlist', { type: 'info', undo: () => { Store.set('cart', before); Pages.cart(); } });
  }));
  const pf = $('#promoForm', main);
  if (pf) pf.onsubmit = (e) => {
    e.preventDefault();
    const code = $('#promoIn', main).value.trim().toUpperCase();
    if (!code) { $('#promoErr', main).textContent = 'Please type a promo code first.'; return; }
    if (!PROMOS[code]) { $('#promoErr', main).textContent = `“${code}” is not a valid code. Check the spelling (e.g. AUTO10).`; $('#promoIn', main).setAttribute('aria-invalid', 'true'); return; }
    Store.set('promo', code); Pages.cart(); toast(`Promo <b>${code}</b> applied — ${PROMOS[code].label}`);
  };
  const pr = $('#promoRm', main); if (pr) pr.onclick = () => { Store.set('promo', ''); Pages.cart(); };
};

/* ---------------- CHECKOUT (3 steps) ---------------- */
const CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Gujranwala', 'Hyderabad', 'Bahawalpur', 'Sargodha', 'Abbottabad'];
Pages.checkout = () => {
  const lines = Cart.lines();
  if (!lines.length) { toast('Your cart is empty — add some parts first.', { type: 'info' }); return Router.go('/cart'); }
  const st = Store.get('checkoutDraft', { step: 1, name: '', phone: '', city: '', address: '', notes: '', pay: 'cod' });
  st.step = Math.min(st.step, 3);
  const promo = Store.get('promo', '');
  const main = render(`<div class="container" style="max-width:980px">
    ${breadcrumbs([['Home', '#/'], ['Cart', '#/cart'], ['Checkout']])}
    <div class="page-head"><h1>Checkout</h1></div>
    <div class="cart-layout"><div id="coBody"></div>
      <aside class="summary card card-pad"><h3>Your order</h3>
        ${lines.map((l) => `<div class="line small"><span>${l.qty} × ${esc(l.part.name)}</span><span class="nowrap">${money(l.part.pkr * l.qty)}</span></div>`).join('')}
        <div id="coTotals"></div>
        <a class="btn btn-ghost btn-sm" href="#/cart" style="margin-top:8px">${icon('edit', 15)} Edit cart</a>
      </aside></div></div>`, 'Checkout');
  const t = Cart.totals(promo);
  $('#coTotals', main).innerHTML = `<div class="line"><span>Subtotal</span><span>${money(t.sub)}</span></div>${t.discount ? `<div class="line" style="color:var(--success)"><span>Promo</span><span>− ${money(t.discount)}</span></div>` : ''}<div class="line"><span>Delivery</span><span>${t.delivery ? money(t.delivery) : 'Free'}</span></div><div class="line total"><span>Total</span><span>${money(t.total)}</span></div>`;
  const body = $('#coBody', main);
  if (!st.name && Auth.user()) st.name = Auth.user().name; // prefill from account
  const save = () => Store.set('checkoutDraft', st);
  const draw = () => {
    const stepper = `<ol class="stepper">${['Delivery', 'Payment', 'Review'].map((s, i) => `<li class="${i + 1 < st.step ? 'done' : i + 1 === st.step ? 'current' : ''}">${s}</li>`).join('')}</ol>`;
    if (st.step === 1) {
      body.innerHTML = stepper + `<form class="card card-pad" id="coForm" novalidate><h3>Delivery details</h3><div class="form-grid">
        ${field('coName', 'Full name', `<input id="coName" data-valid="name" autocomplete="name" value="${esc(st.name)}">`)}
        ${field('coPhone', 'Mobile number', `<input id="coPhone" type="tel" data-valid="phone" autocomplete="tel" placeholder="0300-1234567" value="${esc(st.phone)}">`, 'The rider will call this number')}
        ${field('coCity', 'City', `<select id="coCity" data-valid="required"><option value="">Select city</option>${CITIES.map((c) => `<option ${st.city === c ? 'selected' : ''}>${c}</option>`).join('')}</select>`)}
        <div class="field"><label>Delivery time</label><div class="muted small" id="coEta" style="padding-top:10px">${st.city ? etaText(st.city) : 'Choose a city to see the delivery time'}</div></div>
        <div class="full">${field('coAddr', 'Full address', `<textarea id="coAddr" data-valid="address" autocomplete="street-address" placeholder="House #, street, area / block">${esc(st.address)}</textarea>`)}</div>
        <div class="full">${field('coNotes', 'Notes for the rider (optional)', `<input id="coNotes" value="${esc(st.notes)}" placeholder="e.g. call before coming, near the mosque">`)}</div>
        </div><div class="row between"><span class="small muted">${icon('lock', 14)} Your details are saved only in this browser.</span><button class="btn btn-primary btn-lg" type="submit">Continue to payment ${icon('chevron', 18)}</button></div></form>`;
      const f = $('#coForm', body); liveValidate(f);
      $('#coCity', body).onchange = (e) => ($('#coEta', body).textContent = e.target.value ? etaText(e.target.value) : '');
      $$('input, textarea, select', f).forEach((i) => i.addEventListener('input', () => { st.name = $('#coName', f).value; st.phone = $('#coPhone', f).value; st.city = $('#coCity', f).value; st.address = $('#coAddr', f).value; st.notes = $('#coNotes', f).value; save(); }));
      f.onsubmit = (e) => { e.preventDefault(); if (!validateAll(f)) return toast('Please fix the highlighted fields.', { type: 'error' }); st.step = 2; save(); draw(); body.scrollIntoView({ behavior: 'smooth' }); };
    } else if (st.step === 2) {
      const opts = [['cod', 'truck', 'Cash on delivery', 'Pay the rider in cash when the parcel arrives'], ['jazz', 'phone', 'JazzCash / Easypaisa', 'We send a payment request to your mobile wallet'], ['bank', 'file', 'Bank transfer', 'Transfer to our Meezan Bank account, order ships after confirmation']];
      body.innerHTML = stepper + `<div class="card card-pad"><h3>How would you like to pay?</h3>
        <div class="radio-cards" role="radiogroup">${opts.map(([v, ic, l, d]) => `<label class="radio-card"><input type="radio" name="pay" value="${v}" ${st.pay === v ? 'checked' : ''}>${icon(ic, 22)}<span class="grow"><b>${l}</b><br><span class="small muted">${d}</span></span></label>`).join('')}</div>
        <div class="notice" style="margin-top:14px">${icon('info')}<div class="small">This is a demo store — no real payment is taken.</div></div>
        <div class="row between" style="margin-top:18px"><button class="btn btn-ghost" id="coBack">${icon('chevronL', 16)} Back</button><button class="btn btn-primary btn-lg" id="coNext">Review order ${icon('chevron', 18)}</button></div></div>`;
      $$('input[name=pay]', body).forEach((r) => (r.onchange = () => { st.pay = r.value; save(); }));
      $('#coBack', body).onclick = () => { st.step = 1; save(); draw(); };
      $('#coNext', body).onclick = () => { st.step = 3; save(); draw(); };
    } else {
      const payName = { cod: 'Cash on delivery', jazz: 'JazzCash / Easypaisa', bank: 'Bank transfer' }[st.pay];
      body.innerHTML = stepper + `<div class="card card-pad"><h3>Review & place order</h3>
        <table class="spec-table">
          <tr><th>Deliver to</th><td>${esc(st.name)} · ${esc(st.phone)}<br>${esc(st.address)}, ${esc(st.city)} <button class="link-btn small" data-goto="1">Edit</button></td></tr>
          <tr><th>Arrives</th><td>${etaText(st.city)}</td></tr>
          <tr><th>Payment</th><td>${payName} <button class="link-btn small" data-goto="2">Edit</button></td></tr>
          <tr><th>Total</th><td><b>${money(t.total)}</b></td></tr></table>
        <label class="check" style="margin-top:14px"><input type="checkbox" id="coAgree"> I have checked that these parts fit my car and agree to the 7-day return policy.</label>
        <div class="row between" style="margin-top:18px"><button class="btn btn-ghost" data-goto="2">${icon('chevronL', 16)} Back</button><button class="btn btn-primary btn-lg" id="coPlace" disabled>${icon('lock', 17)} Place order · ${money(t.total)}</button></div></div>`;
      $$('[data-goto]', body).forEach((b) => (b.onclick = () => { st.step = +b.dataset.goto; save(); draw(); }));
      $('#coAgree', body).onchange = (e) => ($('#coPlace', body).disabled = !e.target.checked);
      $('#coPlace', body).onclick = (e) => {
        e.currentTarget.disabled = true; e.currentTarget.innerHTML = 'Placing order…';
        setTimeout(() => {
          const order = { id: uid('ORD'), created: Date.now(), items: lines.map((l) => ({ id: l.id, qty: l.qty, price: l.part.pkr, name: l.part.name })), totals: t, promo, ship: { name: st.name, phone: st.phone, city: st.city, address: st.address, notes: st.notes }, pay: st.pay, status: 'Active' };
          Orders.save([order, ...Orders.list()]);
          // reduce stock
          lines.forEach((l) => { const p = DB.part(l.id); p.stock = Math.max(0, p.stock - l.qty); });
          DB.saveParts();
          Cart.clear(); Store.set('promo', ''); Store.del('checkoutDraft');
          main.innerHTML = `<div class="container"><div class="card success-box" style="max-width:620px;margin:40px auto">
            <div class="success-icon">${icon('check', 44)}</div><h1>Order placed!</h1>
            <p class="muted">Thank you ${esc(st.name.split(' ')[0])}. Your order <b style="color:var(--text)">${order.id}</b> will arrive ${etaText(st.city).toLowerCase()}.<br>We sent the details to ${esc(st.phone)}.</p>
            <div class="row" style="justify-content:center"><a class="btn btn-primary" href="#/orders">Track my order</a><a class="btn btn-outline" href="#/parts">Continue shopping</a></div></div></div>`;
          window.scrollTo(0, 0);
        }, 900);
      };
    }
  };
  draw();
};
const etaText = (city) => (['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi'].includes(city) ? 'In 1–2 working days' : 'In 2–4 working days');
