/* =========================================================
   AutoVerse — Smart tools: EMI, Import duty, Fuel cost, Car quiz
   ========================================================= */

Pages.tools = (p, q) => {
  const tab = ['emi', 'duty', 'fuel', 'quiz'].includes(q.tab) ? q.tab : 'emi';
  const tabs = [['emi', 'calc', 'EMI calculator'], ['duty', 'globe', 'Import duty'], ['fuel', 'fuel', 'Fuel cost'], ['quiz', 'quiz', 'Which car suits me?']];
  const main = render(`<div class="container">
    ${breadcrumbs([['Home', '#/'], ['Smart tools', '#/tools'], [tabs.find((t) => t[0] === tab)[2]]])}
    <div class="page-head"><h1>Smart tools</h1><p class="muted" style="margin:0">Plan your purchase — all results update instantly as you type.</p></div>
    <div class="tabs" role="tablist">${tabs.map(([k, ic, l]) => `<a role="tab" href="#/tools?tab=${k}" aria-selected="${k === tab}">${icon(ic, 17)} ${l}</a>`).join('')}</div>
    <div id="toolBody"></div></div>`, tabs.find((t) => t[0] === tab)[2]);
  Tools[tab]($('#toolBody', main), q);
};

const carOptions = (selId) => Object.entries(REGIONS).map(([k, r]) => `<optgroup label="${r.label}">${DB.cars.filter((c) => c.region === k).map((c) => `<option value="${c.id}" ${selId === c.id ? 'selected' : ''}>${esc(carName(c))} — ${money(c.pkr, { short: true })}</option>`).join('')}</optgroup>`).join('');

const Tools = {
  /* ---------- EMI ---------- */
  emi(root, q) {
    const price0 = +q.price || DB.car('toyota-corolla-altis-grande-2022').pkr;
    root.innerHTML = `<div class="tool-grid">
      <form class="card card-pad" novalidate onsubmit="return false">
        ${field('eCar', 'Pick a car (optional)', `<select id="eCar"><option value="">— Enter a custom price —</option>${carOptions()}</select>`)}
        ${field('ePrice', 'Car price (PKR)', `<input id="ePrice" type="number" min="100000" step="10000" value="${price0}">`, '<span id="ePriceWords"></span>')}
        ${field('eDown', 'Down payment: <b id="eDownOut"></b>', '<input id="eDown" type="range" min="20" max="80" step="5" value="30">', 'Banks in Pakistan require at least 20–30% down')}
        ${field('eMonths', 'Loan period: <b id="eMonthsOut"></b>', '<input id="eMonths" type="range" min="12" max="84" step="12" value="60">')}
        ${field('eRate', 'Yearly markup rate (%)', '<input id="eRate" type="number" min="0" max="40" step="0.25" value="18">', 'KIBOR + bank spread. Islamic (Ijarah) rates are similar.')}
      </form>
      <div class="stack">
        <div class="card card-pad" aria-live="polite"><small class="muted">Your monthly installment</small><div class="result-big" id="eOut"></div>
          <div class="row" style="align-items:center;gap:24px"><div class="chart-box" style="height:180px;width:180px"><canvas id="eChart" aria-label="Chart: loan amount versus markup"></canvas></div><div class="result-rows grow" id="eRows"></div></div></div>
        <div class="card card-pad"><h3>Year-by-year</h3><div class="table-wrap" style="border:0"><table class="table" style="min-width:0"><thead><tr><th>Year</th><th>Paid this year</th><th>Markup part</th><th>Balance left</th></tr></thead><tbody id="eSched"></tbody></table></div></div>
      </div></div>`;
    let chart;
    const calc = () => {
      const price = Math.max(0, +$('#ePrice', root).value || 0);
      const down = +$('#eDown', root).value, n = +$('#eMonths', root).value, rate = clamp(+$('#eRate', root).value || 0, 0, 40);
      const r = rate / 1200, loan = price * (1 - down / 100);
      const emi = r ? (loan * r) / (1 - Math.pow(1 + r, -n)) : loan / n;
      const interest = emi * n - loan;
      $('#ePriceWords', root).textContent = price ? '= ' + money(price, { short: true, cur: 'PKR' }) : 'Please enter a price';
      $('#eDownOut', root).textContent = `${down}% · ${money(price * down / 100)}`;
      $('#eMonthsOut', root).textContent = `${n / 12} year${n > 12 ? 's' : ''} (${n} months)`;
      $('#eOut', root).textContent = money(emi) + ' / month';
      $('#eRows', root).innerHTML = [['Loan amount', money(loan)], ['Total markup', money(interest)], ['Total you pay', money(emi * n + price * down / 100)]].map(([k, v]) => `<div class="line"><span class="muted">${k}</span><b>${v}</b></div>`).join('');
      let bal = loan, rows = '';
      for (let y = 1; y <= n / 12; y++) { let paidI = 0; for (let m = 0; m < 12; m++) { const i = bal * r; paidI += i; bal -= emi - i; } rows += `<tr><td>Year ${y}</td><td>${money(emi * 12)}</td><td>${money(paidI)}</td><td>${money(Math.max(0, bal))}</td></tr>`; }
      $('#eSched', root).innerHTML = rows;
      const data = [Math.round(loan), Math.round(interest)];
      if (chart) { chart.data.datasets[0].data = data; chart.update('none'); }
      else chart = Charts.make($('#eChart', root), { type: 'doughnut', data: { labels: ['Loan', 'Markup'], datasets: [{ data, backgroundColor: ['#111827', '#93c5fd'], borderWidth: 0 }] }, options: { cutout: '68%', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => c.label + ': ' + money(c.raw) } } } } });
    };
    $('#eCar', root).onchange = (e) => { const c = DB.car(e.target.value); if (c) { $('#ePrice', root).value = c.pkr; calc(); } };
    $$('input', root).forEach((i) => (i.oninput = calc));
    calc();
  },

  /* ---------- IMPORT DUTY ---------- */
  duty(root, q) {
    root.innerHTML = `<div class="tool-grid">
      <form class="card card-pad" novalidate onsubmit="return false">
        <div class="notice warn" style="margin-bottom:16px">${icon('alert')}<div class="small"><b>Rough estimate for learning.</b> Real FBR duties depend on the exact model, valuation and current SROs. Always confirm with a clearing agent.</div></div>
        ${field('dCar', 'Pick a Gulf / European / Japanese car (optional)', `<select id="dCar"><option value="">— Custom car —</option>${Object.entries(REGIONS).filter(([k]) => k !== 'asia').map(([k, r]) => `<optgroup label="${r.label}">${DB.cars.filter((c) => c.region === k && c.fuel !== 'Electric').map((c) => `<option value="${c.id}">${esc(carName(c))}</option>`).join('')}</optgroup>`).join('')}</select>`)}
        <div class="form-grid">
          ${field('dUsd', 'Car value (USD)', `<input id="dUsd" type="number" min="1000" step="500" value="${+q.usd || 9700}">`, 'Invoice / assessed value')}
          ${field('dCc', 'Engine (cc)', `<input id="dCc" type="number" min="600" max="7000" step="1" value="${+q.cc || 3564}">`)}
          ${field('dAge', 'Car age (years)', `<input id="dAge" type="number" min="0" max="15" value="${q.age != null ? +q.age : 12}">`)}
          ${field('dFrom', 'Shipping from', '<select id="dFrom"><option value="1200">Saudi Arabia / UAE</option><option value="1500">Japan</option><option value="2600">Europe</option></select>')}
          <div class="field full"><label class="switch"><input type="checkbox" id="dHybrid"> Hybrid car (lower regulatory duty)</label></div>
        </div>
      </form>
      <div class="card card-pad" aria-live="polite"><small class="muted">Estimated landed cost in Pakistan</small><div class="result-big" id="dOut"></div>
        <div id="dWarn"></div>
        <div class="result-rows" id="dRows"></div>
        <div class="chart-box" style="height:220px;margin-top:12px"><canvas id="dChart" aria-label="Chart: cost breakdown"></canvas></div></div></div>`;
    let chart;
    const calc = () => {
      const usd = Math.max(0, +$('#dUsd', root).value || 0), cc = +$('#dCc', root).value || 0, age = +$('#dAge', root).value || 0, ship = +$('#dFrom', root).value, hy = $('#dHybrid', root).checked;
      const v = usd * RATES.USD;
      const slab = cc <= 1000 ? [0.5, 0.15] : cc <= 1500 ? [0.5, 0.3] : cc <= 1800 ? [0.7, 0.5] : cc <= 3000 ? [1.0, 0.8] : [1.0, 1.0];
      const cd = v * slab[0], rd = v * slab[1] * (hy ? 0.5 : 1), acd = v * 0.07;
      const st = (v + cd + rd + acd) * 0.18, it = (v + cd + rd + acd + st) * 0.06;
      const freight = ship * RATES.USD, clearing = 150000;
      const total = v + cd + rd + acd + st + it + freight + clearing;
      $('#dOut', root).textContent = money(total, { cur: 'PKR' });
      $('#dWarn', root).innerHTML = age > 3 ? `<div class="notice danger" style="margin:10px 0">${icon('alert')}<div class="small"><b>Not allowed to import:</b> Pakistan’s import policy only allows used cars up to 3 years old. This car is ${age} years old — the figure is shown for comparison only.</div></div>` : '';
      const rows = [['Car value', v], ['Customs duty', cd], ['Regulatory duty', rd], ['Additional customs duty', acd], ['Sales tax (18%)', st], ['Income tax (6%)', it], ['Shipping & insurance', freight], ['Port & clearing agent', clearing]];
      $('#dRows', root).innerHTML = rows.map(([k, x]) => `<div class="line"><span class="muted">${k}</span><b>${money(x, { cur: 'PKR' })}</b></div>`).join('') + `<div class="line"><span>Taxes as % of car value</span><b>${v ? Math.round(((cd + rd + acd + st + it) / v) * 100) : 0}%</b></div>`;
      const data = [v, cd + rd + acd, st + it, freight + clearing].map(Math.round);
      if (chart) { chart.data.datasets[0].data = data; chart.update('none'); }
      else chart = Charts.make($('#dChart', root), { type: 'bar', data: { labels: ['Car', 'Duties', 'Taxes', 'Shipping & port'], datasets: [{ data, backgroundColor: ['#111827', '#dc2626', '#f59e0b', '#2563eb'], borderRadius: 8 }] }, options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => money(c.raw, { cur: 'PKR' }) } } }, scales: { x: { ticks: { callback: (v) => (v / 1e6).toFixed(0) + 'M' } } } } });
    };
    $('#dCar', root).onchange = (e) => { const c = DB.car(e.target.value); if (!c) return; $('#dUsd', root).value = Math.round(c.pkr / RATES.USD); $('#dCc', root).value = c.cc; $('#dAge', root).value = Math.max(0, 2026 - c.year); $('#dHybrid', root).checked = c.fuel === 'Hybrid'; $('#dFrom', root).value = c.region === 'eu' ? 2600 : c.region === 'jp' ? 1500 : 1200; calc(); };
    $$('input, select', root).forEach((i) => i.id !== 'dCar' && (i.oninput = i.onchange = calc));
    calc();
  },

  /* ---------- FUEL ---------- */
  fuel(root) {
    root.innerHTML = `<div class="tool-grid">
      <form class="card card-pad" novalidate onsubmit="return false">
        ${field('fCar', 'Your car', `<select id="fCar"><option value="">— Enter average manually —</option>${carOptions('toyota-corolla-altis-grande-2022')}</select>`)}
        ${field('fAvg', 'Fuel average (km per litre)', '<input id="fAvg" type="number" min="3" max="40" step="0.5" value="12">')}
        ${field('fKm', 'Distance per day: <b id="fKmOut"></b>', '<input id="fKm" type="range" min="5" max="200" step="5" value="40">')}
        ${field('fDays', 'Driving days per month', '<input id="fDays" type="number" min="1" max="31" value="26">')}
        ${field('fPrice', 'Petrol price (Rs per litre)', '<input id="fPrice" type="number" min="100" max="600" step="1" value="265">', 'Update with the latest OGRA price')}
      </form>
      <div class="stack"><div class="card card-pad" aria-live="polite"><small class="muted">Monthly fuel cost</small><div class="result-big" id="fOut"></div><div class="result-rows" id="fRows"></div></div>
        <div class="card card-pad" id="fTip"></div></div></div>`;
    const calc = () => {
      const avg = Math.max(1, +$('#fAvg', root).value || 1), km = +$('#fKm', root).value, days = +$('#fDays', root).value || 0, price = +$('#fPrice', root).value || 0;
      const month = (km * days / avg) * price;
      $('#fKmOut', root).textContent = km + ' km';
      $('#fOut', root).textContent = money(month, { cur: 'PKR' });
      $('#fRows', root).innerHTML = [['Litres per month', Math.round(km * days / avg) + ' L'], ['Cost per km', 'Rs ' + (price / avg).toFixed(1)], ['Yearly cost', money(month * 12, { cur: 'PKR' })], ['5-year cost', money(month * 60, { cur: 'PKR' })]].map(([k, v]) => `<div class="line"><span class="muted">${k}</span><b>${v}</b></div>`).join('');
      const hyb = DB.car('toyota-aqua-2021');
      const save = month - (km * days / hyb.kmpl) * price;
      $('#fTip', root).innerHTML = save > 1000 ? `<h3>${icon('sparkle')} Save with a hybrid</h3><p class="muted small">A <a href="#/car/${hyb.id}">${esc(carName(hyb))}</a> (${hyb.kmpl} km/l) would cost about <b style="color:var(--success)">${money(save, { cur: 'PKR' })} less per month</b> — that’s ${money(save * 12, { cur: 'PKR' })} a year.</p><a class="btn btn-outline btn-sm" href="#/cars?fuel=Hybrid">Browse hybrids</a>` : `<h3>${icon('check')} Very efficient!</h3><p class="muted small" style="margin:0">Your car is already among the most fuel-efficient choices.</p>`;
    };
    $('#fCar', root).onchange = (e) => { const c = DB.car(e.target.value); if (c && c.kmpl) { $('#fAvg', root).value = c.kmpl; calc(); } else if (c) toast('Electric cars don’t use petrol — about Rs 9 per km on home charging.', { type: 'info' }); };
    $$('input', root).forEach((i) => (i.oninput = calc));
    calc();
  },

  /* ---------- QUIZ ---------- */
  quiz(root) {
    const QS = [
      { k: 'budget', q: 'What is your budget?', o: [['50', 'Under 50 lacs', 'Hatchbacks & small sedans'], ['100', '50 lacs – 1 crore', 'Sedans, crossovers, hybrids'], ['200', '1 – 2 crore', 'Premium SUVs & sport sedans'], ['9999', 'Above 2 crore', 'Luxury, Land Cruisers, Porsches']] },
      { k: 'use', q: 'How will you mostly use the car?', o: [['city', 'City driving', 'Traffic, parking, daily commute'], ['family', 'Family trips', 'Space for kids & luggage'], ['offroad', 'Highways & northern areas', 'Strong, high ground clearance'], ['fun', 'Fun & performance', 'Power and style first']] },
      { k: 'seats', q: 'How many people usually ride?', o: [['4', '1 – 4 people', ''], ['5', '5 people', ''], ['7', '6 – 7 people', 'Need a third row']] },
      { k: 'fuel', q: 'What matters about fuel?', o: [['save', 'Save fuel (hybrid / EV)', 'Lowest running cost'], ['petrol', 'Petrol is fine', 'Easy maintenance everywhere'], ['diesel', 'Diesel torque', 'For heavy use and towing'], ['any', 'No preference', '']] },
      { k: 'cond', q: 'New or used?', o: [['New', 'Brand new only', 'Zero meter, full warranty'], ['Used', 'Inspected used is fine', 'Better value'], ['any', 'Either', '']] },
    ];
    const ans = {};
    let i = 0;
    const score = (c) => {
      let s = 0, max = 0;
      const lim = +ans.budget * 1e5;
      max += 30; s += c.pkr <= lim ? 30 - (c.pkr < lim * 0.3 ? 12 : 0) : c.pkr <= lim * 1.2 ? 12 : 0;
      max += 25; s += { city: ['Hatchback', 'Sedan'].includes(c.body) ? 25 : c.body === 'SUV' && c.cc < 2000 ? 15 : 5, family: c.seats >= 5 && ['SUV', 'Sedan'].includes(c.body) ? 25 : 8, offroad: ['4WD', 'AWD'].includes(c.drive) && ['SUV', 'Pickup'].includes(c.body) ? 25 : c.body === 'SUV' ? 12 : 0, fun: c.hp >= 250 ? 25 : c.hp >= 170 ? 14 : 2 }[ans.use];
      max += 20; s += c.seats >= +ans.seats ? 20 : 0;
      max += 15; s += { save: ['Hybrid', 'Electric'].includes(c.fuel) ? 15 : c.kmpl >= 15 ? 8 : 0, petrol: c.fuel === 'Petrol' ? 15 : 8, diesel: c.fuel === 'Diesel' ? 15 : 0, any: 15 }[ans.fuel];
      max += 10; s += ans.cond === 'any' || c.cond === ans.cond ? 10 : 0;
      return Math.round((s / max) * 100);
    };
    const draw = () => {
      if (i < QS.length) {
        const Q = QS[i];
        root.innerHTML = `<div class="card card-pad" style="max-width:640px;margin:0 auto">
          <div class="row between small muted"><span>Question ${i + 1} of ${QS.length}</span>${i ? '<button class="link-btn small" id="qBack">← Back</button>' : ''}</div>
          <div class="progress" role="progressbar" aria-valuenow="${i}" aria-valuemin="0" aria-valuemax="${QS.length}"><i style="width:${(i / QS.length) * 100}%"></i></div>
          <h2 id="qTitle">${Q.q}</h2>
          <div role="group" aria-labelledby="qTitle">${Q.o.map(([v, l, d]) => `<button class="quiz-opt" data-v="${v}" ${ans[Q.k] === v ? 'style="border-color:var(--ink)"' : ''}>${l}${d ? `<small>${d}</small>` : ''}</button>`).join('')}</div></div>`;
        $$('.quiz-opt', root).forEach((b) => (b.onclick = () => { ans[Q.k] = b.dataset.v; i++; draw(); }));
        const qb = $('#qBack', root); if (qb) qb.onclick = () => { i--; draw(); };
        setTimeout(() => $('.quiz-opt', root)?.focus(), 30);
      } else {
        const top = DB.cars.map((c) => ({ c, m: score(c) })).sort((a, b) => b.m - a.m || a.c.pkr - b.c.pkr).slice(0, 3);
        root.innerHTML = `<div class="section-head"><div><h2>Your best matches</h2><p>Based on your 5 answers. Not quite right? Change an answer.</p></div><button class="btn btn-outline" id="qRetake">${icon('refresh', 16)} Retake quiz</button></div>
          <div class="grid grid-3">${top.map(({ c, m }, k) => `<div style="position:relative"><span class="badge badge-dark" style="position:absolute;z-index:3;right:12px;top:-10px;font-size:.85rem;padding:5px 12px">${k === 0 ? '🏆 ' : ''}${m}% match</span>${carCard(c)}</div>`).join('')}</div>`;
        Img.hydrate(root); bindCardActions(root);
        $('#qRetake', root).onclick = () => { i = 0; Object.keys(ans).forEach((k) => delete ans[k]); draw(); };
      }
    };
    draw();
  },
};
