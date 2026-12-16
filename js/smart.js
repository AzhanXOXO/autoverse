/* =========================================================
   AutoVerse — Smart search: understands plain sentences such as
   "7 seater hybrid under 1 crore" or "sasti japani gaari 50 lakh tak"
   and turns them into showroom filters. Works fully offline.
   ========================================================= */

const SmartSearch = {
  MAKE_ALIAS: { merc: 'Mercedes-Benz', mercedes: 'Mercedes-Benz', benz: 'Mercedes-Benz', vw: 'Volkswagen', 'range rover': 'Land Rover', landrover: 'Land Rover', chevy: 'Chevrolet', beemer: 'BMW' },
  BODY: [[/\b(suvs?|jeeps?|4x4|crossover)\b/, 'SUV'], [/\b(sedans?|saloon)\b/, 'Sedan'], [/\b(hatch(back)?s?|small car|city car|choti)\b/, 'Hatchback'], [/\b(pick ?ups?|trucks?|dala|double cabin)\b/, 'Pickup'], [/\b(coupes?|sports? car|sporty)\b/, 'Coupe']],
  FUEL: [[/\b(hybrids?|hev|phev)\b/, 'Hybrid'], [/\b(electric|ev|evs|battery car|bijli)\b/, 'Electric'], [/\bdiesel\b/, 'Diesel'], [/\bpetrol\b/, 'Petrol']],
  REGION: [[/\b(gulf|gcc|saudi|ksa|dubai|uae|arab|riyadh|middle east)\b/, 'gcc'], [/\b(europe(an)?|german[y]?|british|swedish|french|italian)\b/, 'eu'], [/\b(japan(ese)?|japani)\b/, 'jp'], [/\b(korean?|chinese|china|asian?|local)\b/, 'asia']],
  SORT: [[/\b(cheap(est)?|sasti|sasta|budget|affordable|low price|kam price)\b/, 'priceAsc', 'Cheapest first'], [/\b(luxury|premium|expensive|mehngi)\b/, 'priceDesc', 'Most premium first'],
    [/\b(mileage|fuel ?efficient|economical|average|kam petrol|fuel saving)\b/, 'economy', 'Best fuel average first'], [/\b(powerful|fast(est)?|quick|speed|tez)\b/, 'power', 'Most powerful first'], [/\b(latest|newest)\b/, 'newest', 'Newest first']],
  PART_WORDS: [[/\b(brake|brakes|pads?|rotors?|disc)\b/, 'brakes', 'brake'], [/\b(filters?|air filter|cabin filter)\b/, 'filters', 'filter'], [/\b(oil|lubricant|mobil|engine oil)\b/, 'engine', 'oil'], [/\bspark ?plugs?\b/, 'engine', 'spark plug'],
    [/\b(battery|batteries|alternator|sensor)\b/, 'electrical', 'battery'], [/\b(headlights?|tail ?lights?|bulbs?|led|lights?)\b/, 'lighting', 'light'],
    [/\b(tyres?|tires?|rims?|alloys?|wheels?)\b/, 'tyres', 'tyre'], [/\b(radiator|coolant|water pump|ac gas|cooling)\b/, 'cooling', 'coolant'], [/\b(shocks?|struts?|suspension|bush(es)?|links?)\b/, 'suspension', 'shock'],
    [/\b(wipers?|mirrors?|bumpers?|car cover)\b/, 'body', 'wiper'], [/\b(floor mats?|mats?|seat covers?|dash ?cam|android panel|screen)\b/, 'interior', 'mat']],

  norm(t) { return ' ' + String(t || '').toLowerCase().replace(/[“”"’']/g, ' ').replace(/[,;!?]/g, ' ').replace(/\s+/g, ' ').trim() + ' '; },

  /* Money like "50 lac", "1.5 crore", "80k SAR", "2 million" → PKR */
  money(num, unit, cur) {
    let v = parseFloat(num);
    unit = (unit || '').toLowerCase();
    if (/^(lacs?|lakhs?|l)$/.test(unit)) v *= 1e5;
    else if (/^(crores?|cr)$/.test(unit)) v *= 1e7;
    else if (/^(k|thousand|hazar)$/.test(unit)) v *= 1e3;
    else if (/^(m|million|mn)$/.test(unit)) v *= 1e6;
    const c = (cur || '').toUpperCase().replace('RIYAL', 'SAR').replace('RS', 'PKR').replace('DIRHAM', 'AED').replace('EURO', 'EUR');
    if (RATES[c] && c !== 'PKR') v *= RATES[c];
    return Math.round(v);
  },

  findCars(t) {
    // models mentioned by name (longest match first, e.g. "land cruiser" before "cruiser")
    const models = [...new Set(DB.cars.map((c) => c.model.toLowerCase()))].sort((a, b) => b.length - a.length);
    const hit = [];
    let rest = t;
    for (const m of models) {
      const re = new RegExp('\\b' + m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b');
      if (re.test(rest)) { hit.push(m); rest = rest.replace(re, ' '); }
    }
    return hit.map((m) => {
      const yr = (t.match(new RegExp(m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*(19|20)(\\d\\d)')) || []);
      const year = yr[1] ? +(yr[1] + yr[2]) : null;
      const list = DB.cars.filter((c) => c.model.toLowerCase() === m);
      return { model: m, year, cars: list, best: (year && list.find((c) => c.year === year)) || list.slice().sort((a, b) => b.rating - a.rating)[0] };
    });
  },

  findMakes(t) {
    const out = new Set();
    [...new Set(DB.cars.map((c) => c.make))].forEach((mk) => { if (new RegExp('\\b' + mk.toLowerCase().replace('-', '[- ]?') + '\\b').test(t)) out.add(mk); });
    Object.entries(this.MAKE_ALIAS).forEach(([a, mk]) => { if (new RegExp('\\b' + a + '\\b').test(t)) out.add(mk); });
    return [...out];
  },

  /* Main parser. Returns { q: showroom query, chips: [labels], partCat, partWord, cars: mentioned models } */
  parse(text) {
    const t = this.norm(text);
    const q = {}, chips = [];
    // price range: "between 50 lac and 1 crore" / "50 lac se 1 crore"
    const U = '(?:(lacs?|lakhs?|l|crores?|cr|k|thousand|hazar|m|million|mn)\\b)';
    const C = '(?:\\s*(sar|aed|usd|eur|euro|riyal|dirham|pkr|rs))?';
    const range = t.match(new RegExp(`(?:between|from|se)?\\s*(?:rs\\.? ?|pkr ?)?(\\d+(?:\\.\\d+)?)\\s*${U}?${C}\\s*(?:to|and|-|se|tak)\\s*(?:rs\\.? ?|pkr ?)?(\\d+(?:\\.\\d+)?)\\s*${U}${C}`));
    if (range && (range[2] || range[5])) {
      q.min = this.money(range[1], range[2] || range[5], range[3] || range[6]);
      q.max = this.money(range[4], range[5], range[6] || range[3]);
      if (q.min > q.max) [q.min, q.max] = [q.max, q.min];
      chips.push(`${money(q.min, { short: true })} – ${money(q.max, { short: true })}`);
    } else {
      const m = t.match(new RegExp(`(under|below|less than|max(?:imum)?|upto|up to|within|budget(?: of| is)?|around|about|tak|se kam|over|above|more than|min(?:imum)?|at least)?\\s*(?:rs\\.? ?|pkr ?)?(\\d+(?:\\.\\d+)?)\\s*${U}${C}\\s*(tak|se kam|se zyada|or less|or more|max|budget)?`));
      if (m) {
        const v = this.money(m[2], m[3], m[4]);
        const kw = (m[1] || '') + ' ' + (m[5] || '');
        if (/over|above|more than|min|at least|se zyada|or more/.test(kw)) { q.min = v; chips.push('Over ' + money(v, { short: true })); }
        else if (/around|about/.test(kw)) { q.min = Math.round(v * 0.8); q.max = Math.round(v * 1.2); chips.push('Around ' + money(v, { short: true })); }
        else { q.max = v; chips.push('Under ' + money(v, { short: true })); }
      }
    }
    // seats
    const s = t.match(/\b(\d)\s*\+?\s*(seater|seats?|log|persons?|people|members?)\b/) || t.match(/\bfamily of (\d)\b/);
    if (s) { q.seats = Math.min(+s[1], 8); chips.push(q.seats + '+ seats'); }
    else if (/\b(big|large|bari|joint) family\b|\bfamily of (6|7|8)\b/.test(t)) { q.seats = 7; chips.push('7+ seats (big family)'); }
    else if (/\bfamily\b/.test(t)) { q.seats = 5; chips.push('Family-size (5+ seats)'); }
    // body / fuel / region / condition / transmission
    for (const [re, v] of this.BODY) if (re.test(t)) { q.body = v; chips.push(v); break; }
    for (const [re, v] of this.FUEL) if (re.test(t)) { q.fuel = v; chips.push(v); break; }
    for (const [re, v] of this.REGION) if (re.test(t)) { q.region = v; chips.push(REGIONS[v].label); break; }
    if (/\b(brand ?new|new|naya|nayi|zero meter|0 ?km)\b/.test(t) && !/\bnewest|latest\b/.test(t)) { q.cond = 'New'; chips.push('New'); }
    else if (/\b(used|second ?hand|purani|purana|pre-?owned)\b/.test(t)) { q.cond = 'Used'; chips.push('Used'); }
    if (/\b(auto(matic)?)\b/.test(t)) { q.trans = 'Automatic'; chips.push('Automatic'); }
    // year
    const y = t.match(/\b(?:after|from|newer than|since|or newer|model)?\s*((?:19|20)\d\d)\s*(\+|or newer|and above|ke baad|or later)?/);
    if (y && (y[2] || /after|from|newer|since/.test(y[0]))) { q.ymin = +y[1]; chips.push(y[1] + ' or newer'); }
    // makes & models
    const makes = this.findMakes(t);
    if (makes.length) { q.make = makes.join(','); chips.push(makes.join(' / ')); }
    const cars = this.findCars(t);
    if (cars.length) { q.q = cars[0].model; chips.push('“' + cars[0].cars[0].model + '”'); }
    // sort intent
    for (const [re, v, label] of this.SORT) if (re.test(t)) { q.sort = v; chips.push(label); break; }
    if (!q.sort && /\b(family|reliable|best|recommend)\b/.test(t)) q.sort = 'rating';
    // parts
    let partCat = null, partWord = null;
    for (const [re, cat, word] of this.PART_WORDS) if (re.test(t)) { partCat = cat; partWord = word; break; }
    return { q, chips, partCat, partWord, cars, makes, text: String(text || '').trim() };
  },

  /* True when the sentence has something we understood beyond a plain keyword */
  isSmart(p) { return !!(Object.keys(p.q).filter((k) => k !== 'q' && k !== 'sort').length > 0 || (p.q.sort && p.chips.length > 1)); },

  /* Navigate to the right page for a sentence */
  go(text) {
    const p = this.parse(text);
    if (p.partCat && !this.isSmart(p)) {
      const extra = p.cars[0] ? ' for your ' + p.cars[0].cars[0].model : '';
      Router.go(`/parts?cat=${p.partCat}&smart=${encodeURIComponent(p.text)}`);
      if (extra) toast(`Tip: set your car in <b>My car</b> above to see only parts that fit${esc(extra)}.`, { type: 'info' });
      return p;
    }
    const q = { ...p.q, smart: p.text };
    Router.go('/cars?' + new URLSearchParams(q).toString());
    return p;
  },

  bannerHTML(text, page) {
    const p = this.parse(text);
    return `<div class="smart-banner" role="status">${icon('sparkle', 18)}<div><b>Smart search:</b> “${esc(text)}”
      <div class="smart-chips">${p.chips.length ? p.chips.map((c) => `<span class="chip sm">${esc(c)}</span>`).join('') : '<span class="muted small">Showing keyword matches</span>'}</div></div>
      <a class="link-btn small" href="#/${page}">Clear</a></div>`;
  },

  boxHTML(id, value = '') {
    return `<form class="smart-box" id="${id}" role="search">
      <span class="sb-ic">${icon('sparkle', 18)}</span>
      <label class="sr-only" for="${id}In">Describe the car you want</label>
      <input id="${id}In" type="search" autocomplete="off" value="${esc(value)}" placeholder="Describe it… e.g. “7 seater hybrid under 1 crore” or “sasti japani gaari 50 lakh tak”">
      <button class="btn btn-primary btn-sm" type="submit">Find</button>
    </form>`;
  },
  bindBox(root, id) {
    const f = $('#' + id, root); if (!f) return;
    f.onsubmit = (e) => { e.preventDefault(); const v = $('#' + id + 'In', root).value.trim(); if (!v) return $('#' + id + 'In', root).focus(); SmartSearch.go(v); };
  },
};
