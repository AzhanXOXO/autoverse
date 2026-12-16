/* =========================================================
   AutoVerse — AI Car Assistant ("AutoBot")
   Three brains (chosen in Settings → AI assistant):
   1. Smart offline mode — understands questions using the app's own
      data (cars, parts, garage, service intervals). No internet needed.
   2. Google Gemini — with a Gemini API key (free from Google AI Studio)
      answers come from Gemini, grounded in our catalogue.
   3. Claude AI — with an Anthropic API key, answers come from Claude.
   If the online AI fails (no internet, bad key, limit reached) AutoBot
   explains why and falls back to offline mode, so the user is never stuck.
   ========================================================= */

const AI = {
  MODEL: 'claude-opus-5-5',
  GEMINI_DEFAULT: 'gemini-flash-lite-latest',
  GEMINI_URL: 'https://generativelanguage.googleapis.com/v1beta',
  key() { return Store.get('aiKey', ''); },
  gKey() { return (Store.get('geminiKey', '') || (window.APP_CONFIG && APP_CONFIG.GEMINI_API_KEY) || '').trim(); },
  gModel() { return Store.get('geminiModel', '') || (window.APP_CONFIG && APP_CONFIG.GEMINI_MODEL) || this.GEMINI_DEFAULT; },
  /* 'gemini' | 'claude' | 'offline' — a mode is only used when its key exists */
  mode() {
    const want = Store.get('aiMode', '');
    if (want === 'offline') return 'offline';
    if (want === 'claude' && this.key()) return 'claude';
    if (want === 'gemini' && this.gKey()) return 'gemini';
    if (this.gKey()) return 'gemini';
    if (this.key()) return 'claude';
    return 'offline';
  },
  label(m = this.mode()) { return { gemini: 'Gemini AI', claude: 'Claude AI', offline: 'Offline mode' }[m]; },
  _sdk: null,
  async client() {
    if (!this._sdk) this._sdk = (await import('https://esm.sh/@anthropic-ai/sdk')).default;
    // Demo only: the key is typed by the user and stays in this browser.
    return new this._sdk({ apiKey: this.key(), dangerouslyAllowBrowser: true });
  },

  /* ---------- Google Gemini (REST, streamed with Server-Sent Events) ---------- */
  async gFetch(path, opts = {}) {
    // never wait forever: give up after 40 s and fall back to offline mode
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 40000);
    let r;
    try { r = await fetch(this.GEMINI_URL + path, { ...opts, signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.gKey(), ...(opts.headers || {}) } }); }
    catch (e) { throw Object.assign(new Error(ctl.signal.aborted ? 'Gemini took too long to answer' : 'Network error'), { status: ctl.signal.aborted ? 408 : 0 }); }
    finally { clearTimeout(timer); }
    if (!r.ok) {
      let msg = ''; try { msg = (await r.json()).error.message; } catch {}
      const e = new Error(msg || 'Gemini error ' + r.status); e.status = r.status; throw e;
    }
    return r;
  },
  /* Finds a working Gemini model for this key (Google renames models often) */
  async pickGeminiModel() {
    const r = await this.gFetch('/models?pageSize=200');
    const list = ((await r.json()).models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace('models/', ''));
    const ver = (n) => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0);
    // fastest first: chat needs quick replies, so "flash-lite" beats the slower "flash" and "pro"
    const rank = (n) => (/-flash-lite$/.test(n) ? 300 : /-flash$/.test(n) ? 200 : /flash/.test(n) ? 100 : 0) + ver(n) - (/preview|exp/.test(n) ? 50 : 0);
    const best = list.filter((n) => /^gemini-/.test(n) && !/embedding|vision|aqa|image|tts|live|audio/.test(n)).sort((a, b) => rank(b) - rank(a))[0];
    if (!best) throw Object.assign(new Error('No Gemini chat model is available for this key'), { status: 404 });
    Store.set('geminiModel', best);
    return best;
  },
  async gemini({ system, messages, onText, retry = true }) {
    // first use: pick the newest Gemini model this key can use
    if (!Store.get('geminiModel', '') && !(window.APP_CONFIG && APP_CONFIG.GEMINI_MODEL)) { try { await this.pickGeminiModel(); } catch {} }
    const body = {
      system_instruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { temperature: 0.6 },
    };
    let r;
    try {
      r = await this.gFetch(`/models/${this.gModel()}:streamGenerateContent?alt=sse`, { method: 'POST', body: JSON.stringify(body) });
    } catch (e) {
      // model renamed / retired → find one that works and try once more
      if (retry && (e.status === 404 || (e.status === 400 && /model/i.test(e.message)))) { await this.pickGeminiModel(); return this.gemini({ system, messages, onText, retry: false }); }
      throw e;
    }
    const reader = r.body.getReader(), dec = new TextDecoder();
    let buf = '', text = '', blocked = false;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        try {
          const j = JSON.parse(line.slice(5));
          if (j.promptFeedback && j.promptFeedback.blockReason) blocked = true;
          const c = (j.candidates || [])[0];
          if (c && c.finishReason === 'SAFETY') blocked = true;
          const t = c && c.content && c.content.parts ? c.content.parts.filter((p) => !p.thought).map((p) => p.text || '').join('') : '';
          if (t) { text += t; onText && onText(text); }
        } catch {}
      }
    }
    return { text, refused: blocked && !text, model: this.gModel() };
  },

  /* ---------- One call for every provider ---------- */
  async chat({ system, messages, onText }) {
    const m = this.mode();
    if (m === 'gemini') return this.gemini({ system, messages, onText });
    if (m === 'claude') {
      const client = await this.client();
      const stream = client.beta.messages.stream({
        model: this.MODEL, max_tokens: 16000,
        output_config: { effort: 'low' }, // short chat answers
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        system, messages,
      });
      let text = '';
      for await (const ev of stream) if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') { text += ev.delta.text; onText && onText(text); }
      const final = await stream.finalMessage();
      return { text, refused: final.stop_reason === 'refusal', model: final.model };
    }
    throw Object.assign(new Error('offline'), { status: 0 });
  },
  /* Plain-language reason for an AI error (HCI: helpful error messages) */
  why(e) {
    const s = e && e.status, p = this.label();
    if (s === 400 && /key/i.test(e.message || '')) return 'the ' + p + ' API key in Settings is not valid';
    if (s === 401 || s === 403) return 'the ' + p + ' API key in Settings is not valid or not allowed';
    if (s === 408) return p + ' took too long to answer — please try again';
    if (s === 429) return p + ' says the free limit is reached — wait a minute and try again';
    if (s) return p + ' returned an error (' + s + ')';
    return 'there is no internet connection';
  },
  catalogue() {
    if (this._cat) return this._cat;
    const cars = DB.cars.map((c) => `${c.id} | ${c.year} ${c.make} ${c.model} ${c.variant} | ${c.cond}${c.km ? ' ' + c.km + 'km' : ''} | ${c.body}, ${c.fuel}, ${c.seats} seats, ${c.hp}hp, ${c.kmpl || '-'}km/l | ${REGIONS[c.region].label} | Rs ${c.pkr} | ${showroomOf(c).city}`).join('\n');
    const parts = DB.parts.map((p) => `${p.id} | ${p.name} | ${p.brand} ${p.type} | ${p.cat} | Rs ${p.pkr} | fits: ${p.fits.join(', ')}`).join('\n');
    return (this._cat = `CARS (id | name | condition | specs | region | price PKR | showroom)\n${cars}\n\nPARTS (id | name | brand | category | price PKR | fits make-model:years, * = universal)\n${parts}`);
  },
  system() {
    return `You are AutoBot, the friendly car expert inside AutoVerse — a Pakistani car showroom and spare-parts web app (a university HCI project).
Help the user choose cars, find the right spare parts, understand maintenance, prices and finance.
Rules:
- Recommend ONLY cars and parts from the catalogue below; never invent stock or prices.
- Respect the user's budget strictly: 1 crore = Rs 10,000,000 and 1 lac = Rs 100,000. Only recommend cars whose price is at or under the budget. If none fit, say so clearly and then show the closest options, labelled "above budget".
- Check every requirement (seats, fuel, body type, budget) against the catalogue numbers before recommending.
- When you mention a catalogue item, write its tag exactly like [[car:ID]] or [[part:ID]] — the app turns tags into clickable cards. Mention at most 4 items.
- Keep answers short: 2–6 sentences or a few bullets. Prices are in Pakistani Rupees (use lacs/crore).
- If the app context names a website language, reply in that language. Otherwise reply in the same language the user writes in; for Urdu or Roman Urdu reply in Roman Urdu (Latin letters). Never use Hindi/Devanagari script.
- For EMI use 30% down payment, 18% yearly markup, 5 years unless the user says otherwise.
- If a question is not about cars, politely bring the chat back to cars.

${this.catalogue()}`;
  },
  context() {
    const g = Garage.active();
    const cart = Cart.items().map((i) => `${i.qty}x ${i.id}`).join(', ');
    const lang = typeof I18N !== 'undefined' && I18N.lang !== 'en' ? ` The website is set to ${LANGS[I18N.lang].label}: reply in ${LANGS[I18N.lang].ai}.` : '';
    return `[App context — user's garage car: ${g ? `${g.year} ${g.make} ${g.model}, odometer ${g.km || 0} km` : 'none'}; cart: ${cart || 'empty'}; page: ${location.hash}.${lang}]`;
  },
};

/* ---------------- Offline brain ---------------- */
const Brain = {
  emi(pkr, down = 0.3, rate = 0.18, yrs = 5) { const P = pkr * (1 - down), r = rate / 12, n = yrs * 12; return Math.round((P * r) / (1 - Math.pow(1 + r, -n))); },
  top(cars, n = 3) { return cars.slice().sort((a, b) => (b.featured ? 0.2 : 0) + b.rating - ((a.featured ? 0.2 : 0) + a.rating)).slice(0, n); },
  carLine(c) { return `<b>${esc(carName(c))}</b> — ${money(c.pkr, { short: true })}, ${c.seats} seats, ${c.fuel}${c.kmpl ? ', ' + c.kmpl + ' km/l' : ''}`; },

  answer(text) {
    const t = SmartSearch.norm(text);
    const p = SmartSearch.parse(text);
    const g = Garage.active();
    const has = (re) => re.test(t);
    const mentioned = p.cars.map((x) => x.best);

    // greetings & help
    if (has(/^ ?(hi|hello|hey|salam|assalam|aoa|asalam|slam|hola)\b/) && t.trim().split(' ').length <= 4)
      return { text: `Hello${Auth.user() ? ' ' + esc(Auth.user().name.split(' ')[0]) : ''}! 👋 I’m <b>AutoBot</b>. Tell me what you need in your own words — I can suggest cars, find parts that fit your car, work out EMI, or remind you about service.`, suggest: ['Family car under 1 crore', 'Brake pads for Corolla', 'EMI for Honda Civic'] };
    if (has(/\b(help|what can you do|kya kar sakte|features)\b/))
      return { text: 'I can:<ul><li>Suggest cars from a sentence — “7 seater hybrid under 1 crore”</li><li>Compare two cars — “Corolla vs Civic”</li><li>Find parts that fit — “oil filter for my car”</li><li>Work out monthly EMI — “EMI for Fortuner”</li><li>Tell you when service is due — “when should I change oil?”</li><li>Open pages — “open my cart”</li></ul>', suggest: ['Corolla vs Civic', 'Oil filter for my car', 'When is my service due?'] };
    if (has(/\b(thanks?|thank you|shukriya|jazakallah|great|nice)\b/) && t.trim().split(' ').length <= 5)
      return { text: 'You’re welcome! Anything else I can help with? 🚗' };

    // navigation
    const nav = [[/\b(cart|basket)\b/, '/cart', 'Open cart'], [/\bgarage\b/, '/garage', 'Open My Garage'], [/\borders?\b/, '/orders', 'My orders'], [/\b(test ?drives?|bookings?)\b/, '/bookings', 'My test drives'], [/\b(wish ?list|saved)\b/, '/wishlist', 'Wishlist'], [/\bsettings?\b/, '/settings', 'Settings'], [/\b(showrooms?|map|location|address)\b/, '/showrooms', 'Showrooms map'], [/\bcompare page\b/, '/compare', 'Compare']];
    if (has(/\b(open|go to|show me my|take me|kholo|dikhao)\b/)) for (const [re, h, l] of nav) if (re.test(t)) return { text: `Sure — opening <b>${l.replace(/^Open /, '')}</b>…`, go: h, actions: [{ label: l, href: h }] };

    // compare
    if ((has(/\b(vs|versus|compare|better|ya|or)\b/)) && mentioned.length >= 2) {
      const [a, b] = mentioned;
      const row = (l, x, y, best) => `<tr><th>${l}</th><td${best === 0 ? ' class="best"' : ''}>${x}</td><td${best === 1 ? ' class="best"' : ''}>${y}</td></tr>`;
      const lo = (x, y) => (x === y ? -1 : x < y ? 0 : 1), hi = (x, y) => (x === y ? -1 : x > y ? 0 : 1);
      const html = `<table class="bot-table"><tr><th></th><th>${esc(a.make + ' ' + a.model)}</th><th>${esc(b.make + ' ' + b.model)}</th></tr>
        ${row('Price', money(a.pkr, { short: true }), money(b.pkr, { short: true }), lo(a.pkr, b.pkr))}${row('Power', a.hp + ' hp', b.hp + ' hp', hi(a.hp, b.hp))}
        ${row('Fuel avg', (a.kmpl || '–') + ' km/l', (b.kmpl || '–') + ' km/l', hi(a.kmpl || 0, b.kmpl || 0))}${row('Seats', a.seats, b.seats, hi(a.seats, b.seats))}${row('Rating', a.rating + '★', b.rating + '★', hi(a.rating, b.rating))}</table>`;
      const cheaper = a.pkr < b.pkr ? a : b, eco = (a.kmpl || 0) > (b.kmpl || 0) ? a : b;
      return { text: `Here’s a quick comparison (green = better):${html}<b>${esc(cheaper.model)}</b> is cheaper, <b>${esc(eco.model)}</b> saves more fuel.`, cars: [a.id, b.id], actions: [{ label: 'Open full comparison', fn: () => { Store.set('compare', [a.id, b.id]); Router.go('/compare'); } }] };
    }

    // EMI / finance
    if (has(/\b(emi|instal+ments?|qist|monthly|per month|finance|loan|lease|mahana)\b/)) {
      const c = mentioned[0];
      if (!c) return { text: 'Which car should I calculate the EMI for? For example “EMI for Honda Civic”. You can also use the full calculator.', actions: [{ label: 'EMI calculator', href: '/tools?tab=emi' }], suggest: ['EMI for Corolla', 'EMI for Fortuner'] };
      const m = this.emi(c.pkr);
      return { text: `For the <b>${esc(carName(c))}</b> (${money(c.pkr)}), with 30% down payment (${money(c.pkr * 0.3)}) over 5 years at about 18% markup, the EMI is roughly <b>${money(m)}/month</b>. Banks may differ slightly.`, cars: [c.id], actions: [{ label: 'Change down payment / years', href: '/car/' + c.id + '?tab=finance' }] };
    }

    // import duty
    if (has(/\b(duty|import|customs|tax)\b/)) return { text: 'Import duty in Pakistan depends on the engine size, the car’s age (max 3 years old for gift/transfer schemes) and its value. Try our estimator for a full breakdown.', actions: [{ label: 'Import duty estimator', href: '/tools?tab=duty' }] };

    // maintenance / service
    if (has(/\b(service|maintenance|tuning)\b/) || (has(/\b(when|kab|due|how often|interval|kitne km)\b/) && has(/\b(oil|change|badal|filter|plugs?|brakes?|coolant|tyres?)\b/))) {
      if (!g) return { text: `General service intervals: ${SERVICE_ITEMS.slice(0, 5).map((s) => `${esc(s.name)} every <b>${s.every.toLocaleString()} km</b>`).join('; ')}. Add your car to <b>My Garage</b> and I’ll tell you exactly what is due.`, actions: [{ label: 'Add my car', href: '/garage' }] };
      const due = SERVICE_ITEMS.map((s) => ({ s, st: serviceState(g, s) })).sort((a, b) => a.st.left - b.st.left);
      const list = due.slice(0, 3).map(({ s, st }) => `<li>${esc(s.name)}: ${st.left <= 0 ? `<b style="color:var(--danger)">overdue by ${Math.abs(st.left).toLocaleString()} km</b>` : `due in <b>${st.left.toLocaleString()} km</b>`}</li>`).join('');
      return { text: `For your <b>${esc(g.year + ' ' + g.make + ' ' + g.model)}</b> at ${(g.km || 0).toLocaleString()} km:<ul>${list}</ul>`, actions: [{ label: 'Open maintenance tracker', href: '/garage' }] };
    }

    // spare parts
    if (p.partCat) {
      const forCar = p.cars[0] ? { make: p.cars[0].best.make, model: p.cars[0].best.model, year: p.cars[0].year || p.cars[0].best.year } : (/\b(my|meri|mera|apni)\b/.test(t) || g ? g : null);
      const word = p.partWord;
      let list = DB.parts.filter((x) => x.cat === p.partCat);
      const byWord = list.filter((x) => x.name.toLowerCase().includes(word));
      if (byWord.length) list = byWord;
      if (forCar) {
        const fit = list.filter((x) => fitStatus(x, forCar) === 'yes');
        const uni = list.filter((x) => fitStatus(x, forCar) === 'uni');
        const pick = [...fit, ...uni].slice(0, 3);
        if (!pick.length) return { text: `Sorry, I couldn’t find a ${esc(word)} that fits a <b>${esc(forCar.year + ' ' + forCar.make + ' ' + forCar.model)}</b> in stock right now. You can browse the full category.`, actions: [{ label: 'Browse ' + PART_CATEGORIES.find((c) => c.id === p.partCat).name, href: '/parts?cat=' + p.partCat }] };
        return { text: `These ${fit.length ? 'fit' : 'are universal and fit'} your <b>${esc(forCar.year + ' ' + forCar.make + ' ' + forCar.model)}</b>:`, parts: pick.map((x) => x.id), actions: [{ label: 'See all that fit', href: '/parts?cat=' + p.partCat }] };
      }
      return { text: `Here are popular ${esc(word)} options. Tell me your car (e.g. “for Corolla 2020”) and I’ll show only the ones that fit.`, parts: this.top2(list).map((x) => x.id), suggest: [`${word} for Corolla 2020`, `${word} for Civic`] };
    }

    // one specific car
    if (mentioned.length === 1 && !SmartSearch.isSmart(p)) {
      const c = mentioned[0], all = p.cars[0].cars;
      return { text: `${this.carLine(c)}. ${esc(c.variant)} with ${engineText(c)}, ${c.cond === 'Used' ? kmText(c) + ' driven' : 'brand new'}, at our ${esc(showroomOf(c).city)} showroom.${all.length > 1 ? ` We have <b>${all.length}</b> ${esc(c.model)} options.` : ''} EMI from about ${money(this.emi(c.pkr))}/month.`, cars: all.slice(0, 3).map((x) => x.id), actions: [{ label: 'Book a test drive', href: '/car/' + c.id }] };
    }

    // car recommendations
    if (SmartSearch.isSmart(p) || has(/\b(suggest|recommend|which car|konsi|kaunsi|best car|buy|lena|leni|gaari|gari|gaadi|car for)\b/)) {
      let res = filterCars(p.q);
      let note = '';
      if (!res.length && (p.q.max || p.q.min)) { const q2 = { ...p.q }; delete q2.max; delete q2.min; res = filterCars(q2); if (res.length) note = `Nothing matched that exact budget, so here are the closest options. `; }
      if (!res.length) return { text: 'I couldn’t find a car matching all of that. Try removing one requirement — for example the budget or the fuel type.', suggest: ['SUV under 2 crore', 'Hybrid sedan', 'Cheapest Japanese car'] };
      const sorted = p.q.sort && SORTS[p.q.sort] ? res.slice().sort(SORTS[p.q.sort][1]).slice(0, 3) : this.top(res);
      const understood = p.chips.length ? `I understood: <b>${p.chips.map(esc).join(' · ')}</b>. ` : '';
      return { text: `${understood}${note}${res.length} car${res.length === 1 ? '' : 's'} match — my top picks:`, cars: sorted.map((c) => c.id), actions: [{ label: res.length === 1 ? 'Open in showroom' : `See all ${res.length} results`, fn: () => SmartSearch.go(text) }] };
    }

    return { text: 'Hmm, I’m not sure I understood that. I’m best with car questions — try one of these:', suggest: ['Family car under 1 crore', 'Corolla vs Civic', 'Brake pads for my car', 'EMI for Fortuner'] };
  },
  top2(list) { return list.slice().sort((a, b) => b.rating - a.rating).slice(0, 3); },
};

/* ---------------- Chat widget ---------------- */
const Bot = {
  log() { return Store.get('botChat', []); },
  save(l) { Store.set('botChat', l.slice(-30)); },
  init() {
    if ($('#botBtn')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <button class="bot-btn" id="botBtn" aria-label="Open AI car assistant" aria-expanded="false" aria-controls="botPanel">${icon('sparkle', 22)}<span>Ask AI</span></button>
      <section class="bot-panel" id="botPanel" role="dialog" aria-modal="false" aria-labelledby="botTitle" hidden>
        <header class="bot-head"><span class="bot-av">${icon('sparkle', 18)}</span><div class="grow"><b id="botTitle">AutoBot · AI assistant</b><span class="small" id="botMode"></span></div>
          <button class="icon-btn" id="botClear" aria-label="Start a new chat" title="New chat">${icon('refresh', 17)}</button>
          <button class="icon-btn" id="botClose" aria-label="Close assistant">${icon('x', 18)}</button></header>
        <div class="bot-msgs" id="botMsgs" aria-live="polite"></div>
        <div class="bot-sugg" id="botSugg"></div>
        <form class="bot-input" id="botForm"><label class="sr-only" for="botIn">Ask about cars or parts</label>
          <input id="botIn" autocomplete="off" placeholder="Ask anything… e.g. family car under 1 crore" maxlength="400">
          <button class="btn btn-primary" id="botSend" aria-label="Send">${icon('send', 18)}</button></form>
      </section>`);
    $('#botBtn').onclick = () => this.toggle();
    $('#botClose').onclick = () => this.toggle(false);
    $('#botClear').onclick = () => { const old = this.log(); this.save([]); this.draw(); toast('Chat cleared', { type: 'info', undo: () => { this.save(old); this.draw(); } }); };
    $('#botPanel').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); this.toggle(false); } });
    $('#botForm').onsubmit = (e) => { e.preventDefault(); const v = $('#botIn').value.trim(); if (v && !this.busy) { $('#botIn').value = ''; this.ask(v); } };
  },
  toggle(on) {
    const p = $('#botPanel'), b = $('#botBtn');
    on = on ?? p.hidden;
    p.hidden = !on; b.setAttribute('aria-expanded', on); b.classList.toggle('open', on);
    if (on) { this.draw(); setTimeout(() => $('#botIn').focus(), 30); } else b.focus();
  },
  modeLabel() {
    const m = AI.mode();
    $('#botMode').innerHTML = m !== 'offline' ? `<span class="dot on"></span> ${AI.label(m)} · <a href="#/settings?ai=1">change</a>` : `<span class="dot"></span> Offline mode · <a href="#/settings?ai=1">Turn on Gemini AI</a>`;
  },
  draw() {
    this.modeLabel();
    const l = this.log(), box = $('#botMsgs');
    if (!l.length) {
      box.innerHTML = `<div class="bot-welcome">${icon('sparkle', 28)}<h3>Hi${Auth.user() ? ' ' + esc(Auth.user().name.split(' ')[0]) : ''}! How can I help?</h3><p class="small muted">Ask in English or Roman Urdu — I know every car and part in our store${Garage.active() ? ' and your ' + esc(Garage.active().model) : ''}.</p></div>`;
      this.suggest(['Family car under 1 crore', 'Corolla vs Civic', Garage.active() ? 'When is my service due?' : 'Brake pads for Corolla 2020', 'EMI for Toyota Fortuner']);
    } else {
      box.innerHTML = l.map((m) => this.bubble(m)).join('');
      this.suggest(l[l.length - 1].suggest || []);
      this.bindActions(box, l);
      box.scrollTop = box.scrollHeight;
    }
    Img.hydrate(box); bindCardActions(box);
  },
  suggest(list) {
    $('#botSugg').innerHTML = list.map((s) => `<button class="chip sm" type="button">${esc(s)}</button>`).join('');
    $$('#botSugg button').forEach((b) => (b.onclick = () => !this.busy && this.ask(b.textContent)));
  },
  mini(kind, id) {
    if (kind === 'car') { const c = DB.car(id); if (!c) return ''; return `<a class="bot-card" href="#/car/${c.id}">${Img.tag(c.img, c.must, 0, '', carName(c))}<span><b>${esc(carName(c))}</b><small>${esc(c.variant)}</small><em>${money(c.pkr, { short: true })}</em></span></a>`; }
    const p = DB.part(id); if (!p) return '';
    return `<div class="bot-card"><a href="#/part/${p.id}">${Img.tag(p.img, '', 0, '', p.name)}</a><span><a href="#/part/${p.id}"><b>${esc(p.name)}</b></a><small>${esc(p.brand)} · ${esc(p.type)}</small><em>${money(p.pkr)}</em></span><button class="btn btn-outline btn-sm" data-add="${p.id}" aria-label="Add ${esc(p.name)} to cart">${icon('cart', 15)}</button></div>`;
  },
  bubble(m) {
    if (m.role === 'user') return `<div class="msg user"><p>${esc(m.text)}</p></div>`;
    let html = m.html || '';
    // AI answers: turn [[car:id]] tags into names + cards
    const tags = []; html = html.replace(/\[\[(car|part):([\w-]+)\]\]/g, (_, k, id) => { tags.push([k, id]); const x = k === 'car' ? DB.car(id) : DB.part(id); return x ? `<b>${esc(k === 'car' ? carName(x) : x.name)}</b>` : ''; });
    const cards = [...(m.cars || []).map((id) => ['car', id]), ...(m.parts || []).map((id) => ['part', id]), ...tags].filter((v, i, a) => a.findIndex((w) => w[1] === v[1]) === i).slice(0, 4);
    return `<div class="msg bot">${m.src === 'claude' || m.src === 'gemini' ? `<span class="src">${m.src === 'gemini' ? 'Gemini' : 'Claude'}</span>` : ''}<div class="txt">${html}</div>
      ${cards.length ? `<div class="bot-cards">${cards.map(([k, id]) => this.mini(k, id)).join('')}</div>` : ''}
      ${(m.actions || []).length ? `<div class="bot-acts">${m.actions.map((a, i) => (a.href ? `<a class="btn btn-ghost btn-sm" href="#${a.href}">${esc(a.label)} →</a>` : `<button class="btn btn-ghost btn-sm" data-act="${i}">${esc(a.label)} →</button>`)).join('')}</div>` : ''}</div>`;
  },
  bindActions(box, l) {
    const msgs = $$('.msg', box);
    msgs.forEach((el, i) => $$('[data-act]', el).forEach((b) => (b.onclick = () => { const a = l[i].actions[+b.dataset.act]; a.fn ? a.fn() : null; })));
  },
  async ask(text) {
    const l = this.log();
    l.push({ role: 'user', text });
    this.save(l); this.draw();
    this.busy = true; $('#botSend').disabled = true;
    const box = $('#botMsgs');
    box.insertAdjacentHTML('beforeend', '<div class="msg bot typing" id="botTyping"><span></span><span></span><span></span></div>');
    box.scrollTop = box.scrollHeight;
    let reply;
    if (AI.mode() !== 'offline') reply = await this.askAI(l);
    else { await new Promise((r) => setTimeout(r, 450)); reply = this.offline(text); }
    $('#botTyping')?.remove();
    const l2 = this.log(); l2.push(reply);
    // actions with functions can't be stored — rebuild offline ones on redraw
    this.save(l2.map((m) => (m.actions ? { ...m, actions: m.actions.filter((a) => a.href) } : m)));
    this._live = reply;
    this.busy = false; $('#botSend').disabled = false;
    this.draw();
    // keep function actions for the latest reply
    if (reply.actions && reply.actions.some((a) => a.fn)) {
      const last = $$('#botMsgs .msg').pop();
      last.querySelector('.bot-acts')?.remove();
      last.insertAdjacentHTML('beforeend', `<div class="bot-acts">${reply.actions.map((a, i) => (a.href ? `<a class="btn btn-ghost btn-sm" href="#${a.href}">${esc(a.label)} →</a>` : `<button class="btn btn-ghost btn-sm" data-live="${i}">${esc(a.label)} →</button>`)).join('')}</div>`);
      $$('[data-live]', last).forEach((b) => (b.onclick = () => reply.actions[+b.dataset.live].fn()));
    }
    if (reply.go) setTimeout(() => Router.go(reply.go), 600);
    $('#botIn').focus();
  },
  offline(text) {
    try { const a = Brain.answer(text); return { role: 'bot', src: 'offline', html: a.text, cars: a.cars, parts: a.parts, actions: a.actions, suggest: a.suggest, go: a.go }; }
    catch (e) { console.error(e); return { role: 'bot', html: 'Sorry, something went wrong. Please try asking in a different way.' }; }
  },
  async askAI(l) {
    // conversation for the AI: last 12 turns, plain text
    const history = l.slice(-12).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.role === 'user' ? m.text : (m.raw || (m.html || '').replace(/<[^>]+>/g, ' ')) })).filter((m) => m.content.trim());
    while (history.length && history[0].role !== 'user') history.shift();
    history[history.length - 1].content = AI.context() + '\n' + history[history.length - 1].content;
    const typing = $('#botTyping'), src = AI.mode(), tag = src === 'gemini' ? 'Gemini' : 'Claude';
    try {
      const r = await AI.chat({
        system: AI.system(), messages: history,
        onText: (raw) => { if (typing) { typing.classList.remove('typing'); typing.innerHTML = `<span class="src">${tag}</span><div class="txt">${this.md(raw.replace(/\[\[(car|part):[\w-]*\]?\]?/g, '…'))}</div>`; $('#botMsgs').scrollTop = 1e9; } },
      });
      if (r.refused || !r.text.trim()) return { role: 'bot', src, html: 'Sorry, I can’t help with that one. Ask me anything about cars or parts!' };
      return { role: 'bot', src, html: this.md(r.text), raw: r.text };
    } catch (e) {
      console.warn(tag + ' error', e);
      const ans = this.offline(l[l.length - 1].text);
      ans.html = `<p class="small muted">${icon('alert', 13)} Couldn’t reach ${tag}: ${AI.why(e)}. Answering in offline mode:</p>` + ans.html;
      return ans;
    }
  },
  md(s) {
    return esc(s).replace(/\[\[(car|part):([\w-]+)\]\]/g, '[[$1:$2]]')
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\n)[-*] (.+)/g, '$1• $2').replace(/\n/g, '<br>');
  },
};
