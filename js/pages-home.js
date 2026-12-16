/* =========================================================
   AutoVerse — Home, Help, About, 404
   ========================================================= */
const Pages = {};

function render(html, title) {
  const main = $('#main');
  Charts.destroyAll();
  main.innerHTML = html;
  document.title = (title ? title + ' · ' : '') + 'AutoVerse';
  Img.hydrate(main);
  bindCardActions(main);
  // animate only when the user moves to a new page, not on every filter/search re-render
  const path = Router.parse().path;
  if (path !== Reveal.lastPath) {
    Reveal.lastPath = path;
    main.classList.add('page-enter'); clearTimeout(Reveal.t); Reveal.t = setTimeout(() => main.classList.remove('page-enter'), 600);
    Reveal.scan(main);
  }
  return main;
}

/* Scroll reveal: sections fade up as they come into view (HCI: draws
   attention to new content without blocking it; off when motion is reduced) */
const Reveal = {
  io: null,
  off() { return settings().motion || matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window); },
  scan(root) {
    if (this.off()) return;
    this.io = this.io || new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); this.io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    $$('.section .section-head, .section .grid > *, .section .fit-bar', root).forEach((el) => {
      if (el.classList.contains('reveal')) return;
      const i = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
      el.style.setProperty('--d', Math.min(i, 6) * 70 + 'ms');
      el.classList.add('reveal');
      this.io.observe(el);
    });
  },
};

/* Chart.js instances must be destroyed when leaving a page */
const Charts = {
  list: [],
  make(canvas, cfg) {
    if (!window.Chart) { canvas.parentElement.innerHTML = '<p class="muted small">Charts need an internet connection (Chart.js).</p>'; return null; }
    const dark = document.documentElement.dataset.theme === 'dark';
    Chart.defaults.color = dark ? '#cbd5e1' : '#475569';
    Chart.defaults.borderColor = dark ? '#2a2f3a' : '#e5e7eb';
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    const ch = new Chart(canvas, cfg);
    this.list.push(ch);
    return ch;
  },
  destroyAll() { this.list.forEach((c) => c.destroy()); this.list = []; },
};

/* ---------------- HOME ---------------- */
Pages.home = () => {
  const cars = DB.cars;
  const hero = DB.car('toyota-lc300-gxr-2025') || cars[0];
  const featured = cars.filter((c) => c.featured).slice(0, 8);
  const spot = ['gmc-terrain-2014-slt', 'toyota-corolla-altis-grande-2022'].map((id) => DB.car(id)).filter(Boolean);
  const recent = Recent.get().map((id) => DB.car(id));
  const regionCount = (r) => cars.filter((c) => c.region === r).length;

  const main = render(`
  <section class="hero">
    <div class="container hero-grid">
      <div>
        <span class="badge" style="padding:6px 12px;gap:8px">${Object.values(REGIONS).map((r) => r.flag + " " + r.short).join(" &nbsp;·&nbsp; ")}</span>
        <h1 style="margin-top:14px">Find your next car.<br><span>And every part it needs.</span></h1>
        <p class="lead">${cars.length} hand-picked cars from 6 showrooms, ${DB.parts.length}+ spare parts that are checked to fit your car, and smart tools to plan the purchase.</p>
        <form class="hero-search" id="heroSearch" role="search">
          <label class="sr-only" for="heroQ">Search cars or parts</label>
          <span class="row" style="padding-left:6px;color:var(--text-3)">${icon('search')}</span>
          <input id="heroQ" type="search" placeholder="Try “Corolla” or “7 seater hybrid under 1 crore”" autocomplete="off">
          <label class="sr-only" for="heroIn">Search in</label>
          <select id="heroIn" style="width:auto;border:0;background:var(--surface-2)"><option value="cars">Cars</option><option value="parts">Parts</option></select>
          <button class="btn btn-primary" type="submit">Search</button>
        </form>
        <div class="hero-chips" aria-label="Popular searches">
          <a class="chip" href="#/cars?q=land%20cruiser">Land Cruiser</a>
          <a class="chip" href="#/cars?q=corolla">Corolla</a>
          <a class="chip" href="#/cars?max=5000000">Under 50 lacs</a>
          <a class="chip" href="#/cars?fuel=Hybrid">Hybrids</a>
          <a class="chip" href="#/cars?fuel=Hybrid&seats=7&max=10000000&smart=${encodeURIComponent('7 seater hybrid under 1 crore')}">${icon('sparkle', 14)} 7 seater hybrid under 1 crore</a>
          <a class="chip" href="#/cars?region=gcc">GCC Specs</a>
        </div>
        <div class="hero-stats">
          <div><b>${cars.length}</b><span>Cars in stock</span></div>
          <div><b>${DB.parts.length}+</b><span>Spare parts</span></div>
          <div><b>${SHOWROOMS.length}</b><span>Showrooms</span></div>
          <div><b>4</b><span>Regions</span></div>
        </div>
      </div>
      <a class="hero-img" href="#/car/${hero.id}" aria-label="Featured: ${esc(carName(hero))}">
        ${Img.tag(hero.img, hero.must, 0, '', carName(hero))}
        <span class="tag"><small class="muted">Featured · ${REGIONS[hero.region].flag} ${esc(hero.spec)}</small><br><b>${esc(carName(hero))} ${esc(hero.variant.split(' ')[0])}</b><br><b style="color:#2563eb">${money(hero.pkr, { short: true })}</b></span>
      </a>
    </div>
  </section>

  <section class="section container">
    <div class="section-head"><div><h2>Shop by region</h2><p>Every market has its own specs — choose where your car comes from.</p></div></div>
    <div class="grid grid-4">
      ${Object.entries(REGIONS).map(([k, r]) => `<a class="region-tile" href="#/cars?region=${k}"><span class="flag">${r.flag.replace("rflag", "rflag lg")}</span><b>${r.label}</b><small>${r.desc}</small><span class="count">${regionCount(k)} cars →</span></a>`).join('')}
    </div>
  </section>

  <section class="section container" style="padding-top:0">
    <div class="section-head"><div><h2>Showroom spotlight</h2><p>Two special cars, inspected and ready for viewing.</p></div></div>
    <div class="grid grid-2">
      ${spot.map((c) => `<a class="card" href="#/car/${c.id}" style="display:grid;grid-template-columns:1.1fr 1fr;overflow:hidden;color:inherit;text-decoration:none">
        <span style="min-height:220px">${Img.tag(c.img, c.must, 0, '', carName(c))}</span>
        <span class="card-pad" style="display:flex;flex-direction:column;gap:6px">
          <span class="row"><span class="badge ${c.cond === 'New' ? 'badge-new' : 'badge-used'}">${c.cond}</span><span class="badge">${REGIONS[c.region].flag} ${esc(c.spec)}</span></span>
          <b style="font-size:1.15rem">${esc(carName(c))}</b>
          <span class="muted small">${esc(c.variant)} · ${kmText(c)}</span>
          ${c.inspect ? `<span class="small"><b style="color:var(--success)">${c.inspect.score}/10</b> inspection score</span>` : ''}
          <span class="price" style="margin-top:auto">${money(c.pkr, { short: true })}</span>
          ${marketPrice(c.price) ? `<span class="price-sub">${marketPrice(c.price)} in Saudi market</span>` : ''}
          <span class="link-btn" style="margin-top:6px">View this car →</span>
        </span></a>`).join('')}
    </div>
  </section>

  <section class="section container" style="padding-top:0">
    <div class="section-head"><div><h2>Featured cars</h2><p>Our most-viewed cars this week.</p></div><a class="btn btn-outline" href="#/cars">Browse all ${cars.length} cars ${icon('chevron', 16)}</a></div>
    <div class="grid grid-4">${featured.map(carCard).join('')}</div>
  </section>

  <section class="section container" style="padding-top:0">
    <div class="fit-bar" id="homeFit">
      <h2>${icon('tool')} Find parts for my car<small>Only see parts that are guaranteed to fit</small></h2>
      ${fitSelectsHTML('h')}
      <button class="btn btn-primary" id="hFitGo" disabled>Show parts</button>
    </div>
    <div class="grid grid-4" style="margin-top:20px">
      ${PART_CATEGORIES.slice(0, 8).map((cat) => `<a class="cat-tile" href="#/parts?cat=${cat.id}"><span class="ci">${icon(cat.icon, 22)}</span><span><b>${cat.name}</b><small>${DB.parts.filter((p) => p.cat === cat.id).length} items</small></span></a>`).join('')}
    </div>
  </section>

  <section class="section container" style="padding-top:0">
    <div class="section-head"><div><h2>Smart tools</h2><p>Plan before you buy — free calculators that work in your browser.</p></div></div>
    <div class="grid grid-4">
      ${[['calc', 'EMI / Car Finance', 'Monthly installment for any car', 'emi'], ['globe', 'Import Duty Estimator', 'Rough cost to import from Gulf / Japan', 'duty'], ['fuel', 'Fuel Cost Calculator', 'Your monthly petrol bill', 'fuel'], ['quiz', 'Which car suits me?', '5 quick questions → best matches', 'quiz']]
        .map(([ic, t, d, tab]) => `<a class="region-tile" href="#/tools?tab=${tab}"><span class="ci" style="width:46px;height:46px;border-radius:12px;background:var(--surface-2);display:grid;place-items:center">${icon(ic, 22)}</span><b>${t}</b><small>${d}</small><span class="count">Open tool →</span></a>`).join('')}
    </div>
  </section>

  ${recent.length ? `<section class="section container" style="padding-top:0">
    <div class="section-head"><div><h2>Recently viewed</h2><p>Pick up where you left off.</p></div><button class="btn btn-ghost btn-sm" id="clearRecent">Clear history</button></div>
    <div class="scroll-x">${recent.map(carCard).join('')}</div></section>` : ''}

  <section class="section container" style="padding-top:0">
    <div class="why">
      ${[['shield', 'Inspected cars', 'Every used car gets a 200-point inspection report with a score.'], ['check', 'Guaranteed fitment', 'Add your car to My Garage — we warn you if a part will not fit.'], ['truck', 'Fast delivery', 'Parts delivered across Pakistan in 2–4 days. Free over Rs 20,000.'], ['refresh', '7-day easy returns', 'Wrong part? Return it within 7 days, no questions asked.']]
        .map(([ic, t, d]) => `<div class="card"><div class="w-ic">${icon(ic, 22)}</div><h3>${t}</h3><p class="muted small" style="margin:0">${d}</p></div>`).join('')}
    </div>
  </section>`, 'Home');

  $('#heroSearch', main).onsubmit = (e) => {
    e.preventDefault();
    const q = $('#heroQ', main).value.trim();
    const p = q && SmartSearch.parse(q);
    // Sentences like "7 seater hybrid under 1 crore" are understood by Smart search
    if (p && SmartSearch.isSmart(p) && $('#heroIn', main).value === 'cars') return SmartSearch.go(q);
    if (p && p.partCat && p.q.q === undefined && $('#heroIn', main).value === 'parts' && q.split(' ').length > 2) return SmartSearch.go(q);
    Router.go(`/${$('#heroIn', main).value}${q ? '?q=' + encodeURIComponent(q) : ''}`);
  };
  bindFitSelects(main, 'h', (sel) => { $('#hFitGo', main).disabled = !sel; });
  $('#hFitGo', main).onclick = () => applyFitSelection(main, 'h');
  const cr = $('#clearRecent', main);
  if (cr) cr.onclick = () => { const old = Recent.get(); Store.set('recent', []); Pages.home(); toast('Recently viewed cleared', { type: 'info', undo: () => { Store.set('recent', old); Pages.home(); } }); };
};

/* Make → Model → Year dependent selects (used on Home, Parts and Garage) */
function garageMakes() {
  const map = {};
  DB.cars.forEach((c) => ((map[c.make] ||= new Set()).add(c.model)));
  GARAGE_EXTRA.forEach((c) => ((map[c.make] ||= new Set()).add(c.model)));
  return Object.fromEntries(Object.keys(map).sort().map((k) => [k, [...map[k]].sort()]));
}
function fitSelectsHTML(p, sel = {}) {
  const makes = garageMakes();
  const years = []; for (let y = 2026; y >= 2005; y--) years.push(y);
  return `
    <div><label for="${p}Make">1. Make</label><select id="${p}Make"><option value="">Select make</option>${Object.keys(makes).map((m) => `<option ${sel.make === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
    <div><label for="${p}Model">2. Model</label><select id="${p}Model" ${sel.make ? '' : 'disabled'}><option value="">${sel.make ? 'Select model' : 'Choose make first'}</option>${sel.make ? makes[sel.make].map((m) => `<option ${sel.model === m ? 'selected' : ''}>${m}</option>`).join('') : ''}</select></div>
    <div><label for="${p}Year">3. Year</label><select id="${p}Year" ${sel.model ? '' : 'disabled'}><option value="">${sel.model ? 'Select year' : 'Choose model first'}</option>${years.map((y) => `<option ${+sel.year === y ? 'selected' : ''}>${y}</option>`).join('')}</select></div>`;
}
function bindFitSelects(root, p, onChange) {
  const mk = $('#' + p + 'Make', root), md = $('#' + p + 'Model', root), yr = $('#' + p + 'Year', root);
  const makes = garageMakes();
  const fire = () => onChange && onChange(mk.value && md.value && yr.value ? { make: mk.value, model: md.value, year: +yr.value } : null);
  mk.onchange = () => {
    md.innerHTML = `<option value="">${mk.value ? 'Select model' : 'Choose make first'}</option>` + (mk.value ? makes[mk.value].map((m) => `<option>${m}</option>`).join('') : '');
    md.disabled = !mk.value; yr.disabled = true; yr.value = ''; yr.options[0].text = 'Choose model first';
    fire(); if (mk.value) md.focus();
  };
  md.onchange = () => { yr.disabled = !md.value; yr.options[0].text = md.value ? 'Select year' : 'Choose model first'; fire(); if (md.value) yr.focus(); };
  yr.onchange = fire;
}
function applyFitSelection(root, p) {
  const sel = { make: $('#' + p + 'Make', root).value, model: $('#' + p + 'Model', root).value, year: +$('#' + p + 'Year', root).value };
  if (!sel.make || !sel.model || !sel.year) return toast('Please choose make, model and year.', { type: 'error' });
  const exists = Garage.list().find((g) => g.make === sel.make && g.model === sel.model && +g.year === sel.year);
  if (exists) Garage.setActive(exists.id); else Garage.add({ ...sel, km: 0, nick: '' });
  toast(`Showing parts for your <b>${sel.year} ${esc(sel.make)} ${esc(sel.model)}</b> — saved to My Garage`, { action: { label: 'View garage', fn: () => Router.go('/garage') } });
  Router.go('/parts?fit=1');
}

/* ---------------- HELP / FAQ ---------------- */
const FAQS = [
  ['Buying a car', 'How do I book a test drive?', 'Open any car, press “Book test drive”, pick a showroom, date and time, then enter your name and phone number. You get a booking code and can add it to your phone calendar.'],
  ['Buying a car', 'What does “GCC Specs” mean?', 'GCC Specs cars are built for Gulf countries (Saudi Arabia, UAE…). They have stronger radiators and AC, rust protection and dust filters — great for Pakistani summers too.'],
  ['Buying a car', 'Why are some prices in SAR or EUR?', 'Gulf and European cars are listed at their home-market price. We convert every price to your chosen currency (change it in Settings). Use the Import Duty Estimator to see the approximate landed cost in Pakistan.'],
  ['Buying a car', 'What is the inspection score?', 'Every used car goes through a 200-point check: exterior, engine, interior and suspension. The score out of 10 is the average. 9+ means “like new”.'],
  ['Spare parts', 'How do I know a part fits my car?', 'Add your car to My Garage (or use the “Find parts for my car” bar). Every part then shows a green “Fits your car” tag or a red “Doesn’t fit” warning. We also warn you in the cart.'],
  ['Spare parts', 'Genuine, OEM or Aftermarket — what is the difference?', 'Genuine = sold in the car maker’s box (e.g. Toyota). OEM = made by the same factory supplier (e.g. Denso) but in their own box — same quality, lower price. Aftermarket = other brands; quality varies.'],
  ['Spare parts', 'Do you have a promo code?', 'Yes — use AUTO10 for 10% off, or HCI2026 for a 15% student discount at checkout.'],
  ['Orders', 'How long does delivery take?', 'Lahore, Karachi and Islamabad: 1–2 days. Other cities: 2–4 days. Delivery is free above Rs 20,000, otherwise Rs 450.'],
  ['Orders', 'Can I cancel my order?', 'Yes, until it is shipped. Go to My Orders and press “Cancel order”. After it ships you can return it within 7 days.'],
  ['Account', 'Is my data saved?', 'Your cart, wishlist, garage, orders and settings are saved in this browser. Clearing browser data or using “Reset demo data” in Settings removes them.'],
];
Pages.help = (params, q) => {
  const main = render(`
  <div class="container">
    ${breadcrumbs([['Home', '#/'], ['Help & FAQ']])}
    <div class="page-head"><h1>Help centre</h1><p class="muted">Search common questions, learn the keyboard shortcuts or send us a message.</p></div>
    <div class="tool-grid">
      <div>
        <div class="input-icon" style="margin-bottom:16px">${icon('search')}<label class="sr-only" for="faqQ">Search questions</label><input id="faqQ" type="search" placeholder="Search questions… e.g. “fit”, “delivery”" value="${esc(q.q || '')}"></div>
        <div class="faq" id="faqList"></div>
      </div>
      <div class="stack">
        <div class="card card-pad">
          <h3>${icon('keyboard')} Keyboard shortcuts</h3>
          <table class="spec-table">
            <tr><th><kbd>/</kbd> or <kbd>Ctrl</kbd>+<kbd>K</kbd></th><td>Open search</td></tr>
            <tr><th><kbd>?</kbd></th><td>Show shortcuts</td></tr>
            <tr><th><kbd>G</kbd> then <kbd>H</kbd></th><td>Go to Home</td></tr>
            <tr><th><kbd>G</kbd> then <kbd>C</kbd></th><td>Go to Cars</td></tr>
            <tr><th><kbd>G</kbd> then <kbd>P</kbd></th><td>Go to Parts</td></tr>
            <tr><th><kbd>D</kbd></th><td>Toggle dark mode</td></tr>
            <tr><th><kbd>Esc</kbd></th><td>Close any dialog</td></tr>
          </table>
          <button class="btn btn-outline btn-sm" id="restartTour" style="margin-top:14px">${icon('refresh', 16)} Restart the guided tour</button>
        </div>
        <form class="card card-pad" id="contactForm" novalidate>
          <h3>${icon('phone')} Contact us</h3>
          ${field('cName', 'Full name', '<input id="cName" data-valid="name" autocomplete="name">')}
          ${field('cEmail', 'Email', '<input id="cEmail" type="email" data-valid="email" autocomplete="email">')}
          ${field('cTopic', 'Topic', '<select id="cTopic" data-valid="required"><option value="">Choose a topic</option><option>Buying a car</option><option>Spare parts order</option><option>Test drive</option><option>Something else</option></select>')}
          ${field('cMsg', 'Message', '<textarea id="cMsg" data-valid="required" maxlength="500"></textarea>', '<span id="cCount">0</span>/500 characters')}
          <button class="btn btn-primary btn-block" type="submit">Send message</button>
        </form>
      </div>
    </div>
  </div>`, 'Help');

  const drawFaq = () => {
    const term = $('#faqQ', main).value.trim().toLowerCase();
    const list = FAQS.filter(([c, qq, a]) => !term || (qq + a + c).toLowerCase().includes(term));
    let lastCat = '';
    $('#faqList', main).innerHTML = list.length ? list.map(([c, qq, a]) => {
      const head = c !== lastCat ? `<h3 style="margin:18px 0 10px">${c}</h3>` : '';
      lastCat = c;
      return head + `<details ${term ? 'open' : ''}><summary>${esc(qq)} ${icon('chevronD', 18)}</summary><p>${esc(a)}</p></details>`;
    }).join('') : emptyState('search', 'No matching questions', `Nothing found for “${esc(term)}”. Try another word or contact us using the form.`);
  };
  drawFaq();
  $('#faqQ', main).oninput = debounce(drawFaq, 150);
  $('#restartTour', main).onclick = () => { Router.go('/'); setTimeout(() => Tour.start(), 400); };
  const form = $('#contactForm', main);
  liveValidate(form);
  $('#cMsg', main).oninput = (e) => ($('#cCount', main).textContent = e.target.value.length);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!validateAll(form)) return toast('Please fix the highlighted fields.', { type: 'error' });
    const name = $('#cName', main).value.trim().split(' ')[0];
    form.reset(); $$('.field', form).forEach((f) => f.classList.remove('is-valid'));
    $('#cCount', main).textContent = 0;
    toast(`Thanks ${esc(name)}! We received your message and will reply within 24 hours.`);
  };
};

/* ---------------- ABOUT ---------------- */
Pages.about = () => {
  render(`
  <div class="container">
    ${breadcrumbs([['Home', '#/'], ['About this project']])}
    <div class="page-head"><h1>About AutoVerse</h1><p class="muted">Human–Computer Interaction (HCI) semester project · 5th semester</p></div>
    <div class="grid grid-2" style="margin-bottom:28px">
      <div class="card team-card"><div class="avatar">AM</div><h3>Azhan Masood</h3><p class="muted">SAP ID: 62914</p></div>
      <div class="card team-card"><div class="avatar">SA</div><h3>Sheikh Saim Abdullah</h3><p class="muted">SAP ID: 63482</p></div>
    </div>
    <div class="card card-pad">
      <h2>What is AutoVerse?</h2>
      <p>AutoVerse is one place for car lovers: a <b>showroom</b> with ${DB.cars.length} cars from the Gulf, Europe, Japan and Asia, a <b>spare-parts store</b> that checks fitment against your own car, and <b>smart tools</b> (EMI, import duty, fuel cost, car-finder quiz). A dealer <b>admin panel</b> manages inventory, orders and test-drive bookings.</p>
      <h3 style="margin-top:20px">HCI principles we followed</h3>
      <ul class="feature-list">
        ${['Visibility of system status — loading skeletons, step indicators, order timelines, live prices',
          'Match with the real world — PKR lacs/crore, GCC flags, Pakistani phone format',
          'User control & freedom — Undo on every remove, Back/Cancel, Esc closes dialogs',
          'Consistency — one button style per action type, same card layout everywhere',
          'Error prevention — fitment warnings, disabled invalid slots, confirmations',
          'Recognition over recall — wishlist, recently viewed, My Garage, saved filters in URL',
          'Flexibility — keyboard shortcuts, search palette, filters & sorting for experts',
          'Minimalist design — clean white layout, progressive disclosure (tabs, accordions)',
          'Error recovery — friendly messages that say what to do next',
          'Help & documentation — guided tour, FAQ search, tooltips',
          'Accessibility — keyboard navigation, focus rings, screen-reader labels, font size & dark mode',
          'Fitts’s & Hick’s laws — large touch targets, multi-step checkout with few choices per step']
          .map((t) => `<li>${icon('check', 18)}<span>${t}</span></li>`).join('')}
      </ul>
      <div class="notice" style="margin-top:20px">${icon('info')}<div><b>Photos & prices.</b> Car and part photos load live from <a href="https://commons.wikimedia.org" target="_blank" rel="noopener">Wikimedia Commons</a> (free licences; hover a photo to see its author). Prices are approximate market estimates from December 2026 and are for demonstration only.</div></div>
    </div>
  </div>`, 'About');
};

/* ---------------- 404 ---------------- */
Pages.notFound = () => {
  render(`<div class="container not-found">
    <div class="big">404</div>
    <h1 style="margin-top:16px">This road doesn’t exist</h1>
    <p class="muted">The page you are looking for was moved or never existed. Let’s get you back on track.</p>
    <div class="row" style="justify-content:center;margin-top:20px">
      <a class="btn btn-primary" href="#/">${icon('home', 18)} Go home</a>
      <a class="btn btn-outline" href="#/cars">Browse cars</a>
      <button class="btn btn-ghost" onclick="Palette.open()">${icon('search', 18)} Search</button>
    </div></div>`, 'Not found');
};
