/* =========================================================
   AutoVerse — download all car & part photos into the project
   so the app shows them even WITHOUT internet (class demo).

   Run once (needs internet), from the project folder:
       node tools/download-images.js
   Options:
       --force      download again even if files already exist
       --cars-only  skip spare-part photos

   Photos come from Wikimedia Commons / Wikipedia (free licences).
   After it finishes, open img/review.html to check every photo.
   ========================================================= */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const FORCE = process.argv.includes('--force');
const CARS_ONLY = process.argv.includes('--cars-only');
const UA = 'AutoVerseStudentProject/1.0 (educational HCI demo; Node.js)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Load the app's own data + image filter so results match the website exactly
const ctx = vm.createContext({ console, setTimeout, clearTimeout });
for (const f of ['js/data/cars.js', 'js/data/parts.js', 'js/core.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
const { CARS, PARTS, GARAGE_EXTRA, Img } = vm.runInContext('({ CARS, PARTS, GARAGE_EXTRA, Img })', ctx);

async function getJSON(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } });
      if (r.status === 429 || r.status >= 500) { await sleep(2000 * (i + 1)); continue; }
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { await sleep(1500 * (i + 1)); }
  }
  return null;
}
async function download(url, file, tries = 4) {
  if (!FORCE && fs.existsSync(file) && fs.statSync(file).size > 2000) return true;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (r.status === 429 || r.status >= 500) { await sleep(2500 * (i + 1)); continue; }
      if (!r.ok) return false;
      fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
      return true;
    } catch (e) { await sleep(1500 * (i + 1)); }
  }
  return false;
}
/* Commons search through api.wikimedia.org (works on networks where commons.wikimedia.org is blocked).
   Converted to the same shape the website's filter expects, so results match the site. */
async function commonsREST(q) {
  const j = await getJSON('https://api.wikimedia.org/core/v1/commons/search/page?limit=40&q=' + encodeURIComponent(q + ' filetype:bitmap'));
  if (!j || !j.pages) return null;
  const pages = {};
  j.pages.forEach((p, i) => {
    const t = p.thumbnail; if (!t || !t.url || !/\/60px-/.test(t.url)) return;
    const big = t.url.replace(/^https:\/\/thumb\.wikimedia\.org/, 'https://upload.wikimedia.org').replace(/\?.*$/, '');
    pages[i] = { index: i, title: p.title, imageinfo: [{ thumburl: big.replace('/60px-', '/960px-'), url: big, width: 1000, height: Math.round(1000 * t.height / t.width), mime: t.mimetype, descriptionurl: 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(p.key), extmetadata: { LicenseShortName: { value: 'CC (see source)' } } }] };
  });
  return { query: { pages } };
}
async function search(q, must) {
  let list = Img.filterPages(await getJSON(Img.commonsURL(q)), must);
  if (list.length < 3) {
    // REST search finds fewer files, so also try neighbouring model years (same generation), then without the year
    const yr = (q.match(/\b(19|20)\d\d\b/) || [])[0];
    const base = q.replace(/\b(19|20)\d\d\b/g, ' ').replace(/\s+/g, ' ').trim();
    const tries = [q, ...(yr ? [`${+yr - 1} ${base}`, `${+yr + 1} ${base}`] : []), ...(must ? [] : [base])];
    const seen = new Set(list.map((x) => x.title));
    for (const t of tries) {
      if (list.length >= 4) break;
      const more = Img.filterPages(await commonsREST(t), must).filter((x) => !/all[ -]?terrain/i.test(x.title) || /all[ -]?terrain/i.test(q));
      more.forEach((x) => { if (!seen.has(x.title)) { seen.add(x.title); list.push(x); } });
    }
  }
  if (must) { const w = must.toLowerCase().split(/\s+/); list = list.filter((x) => w.every((k) => x.title.toLowerCase().includes(k))); }
  if (!list.length) list = Img.wikiPages(await getJSON(Img.wikiURL(q.replace(/\b(19|20)\d\d\b/g, '').trim())));
  return list;
}
const safe = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

(async () => {
  // Build the list of searches the website makes
  const jobs = new Map();
  const add = (q, must, n, dir, label) => { const key = q + '|' + (must || ''); if (!jobs.has(key)) jobs.set(key, { key, q, must, n, dir, label }); };
  // Car photos were hand-picked (exact model, no people) and are already in js/data/images.js — keep them.
  let KEEP = {};
  try { KEEP = vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/data/images.js'), 'utf8') + ';LOCAL_IMAGES'); } catch (e) {}
  CARS.forEach((c) => { const k = c.img + '|' + (c.must || ''); if (!KEEP[k]) add(c.img, c.must, 4, 'cars', `${c.year} ${c.make} ${c.model}`); });
  [...CARS.map((c) => ({ make: c.make, model: c.model })), ...GARAGE_EXTRA].forEach((g) => add(g.make + ' ' + g.model, g.model.toLowerCase().split(' ')[0], 1, 'garage', g.make + ' ' + g.model));
  if (!CARS_ONLY) PARTS.forEach((p) => add(p.img, '', 2, 'parts', p.img));

  ['cars', 'garage', 'parts'].forEach((d) => fs.mkdirSync(path.join(ROOT, 'img', d), { recursive: true }));
  const out = { ...KEEP };
  const missing = [];
  let done = 0;
  const list = [...jobs.values()];
  console.log(`Downloading photos for ${list.length} searches… (this takes 2–5 minutes)\n`);

  const worker = async () => {
    while (list.length) {
      const job = list.shift();
      if (!FORCE && out[job.key] && out[job.key].length >= Math.min(job.n, 3)) { done++; continue; }
      const found = (await search(job.q, job.must)).slice(0, job.n);
      const saved = [];
      for (let i = 0; i < found.length; i++) {
        const ext = (found[i].src.match(/\.(jpe?g|png|webp)(?:$|\?)/i) || [, 'jpg'])[1].toLowerCase().replace('jpeg', 'jpg');
        const rel = `img/${job.dir}/${safe(job.q + '-' + (job.must || ''))}-${i + 1}.${ext}`;
        const ok = (await download(found[i].src, path.join(ROOT, rel))) || (found[i].src.includes('/960px-') && (await download(found[i].src.replace('/960px-', '/640px-'), path.join(ROOT, rel))));
        if (ok) saved.push({ ...found[i], src: rel, remote: found[i].src });
        await sleep(150);
      }
      if (saved.length && saved.length >= (out[job.key] || []).length) out[job.key] = saved; else if (!out[job.key]) missing.push(job.label);
      done++;
      process.stdout.write(`\r  ${done}/${jobs.size}  ${saved.length ? '✓' : '✗'} ${job.label.padEnd(40).slice(0, 40)}`);
      await sleep(900);
    }
  };
  await Promise.all([worker(), worker()]); // gentle: Wikimedia limits fast clients

  fs.writeFileSync(path.join(ROOT, 'js/data/images.js'),
    '/* Car photos: hand-picked (exact model, exterior, no people). Garage & part photos: tools/download-images.js. Source: Wikimedia Commons (free licences). */\nvar LOCAL_IMAGES = ' + JSON.stringify(out, null, 1) + ';\n');

  // Review page: check every car photo at a glance
  const card = (c) => {
    const l = out[c.img + '|' + (c.must || '')] || [];
    return `<section><h3>${c.year} ${c.make} ${c.model} <small>${c.variant}</small></h3><div class="row">${l.map((x) => `<figure><img src="../${x.src}" loading="lazy"><figcaption>${x.src.split('/').pop()}<br>${(x.title || '').replace(/</g, '&lt;')}</figcaption></figure>`).join('') || '<p class="miss">No photo found</p>'}</div></section>`;
  };
  fs.writeFileSync(path.join(ROOT, 'img/review.html'), `<!DOCTYPE html><html><head><meta charset="utf-8"><title>AutoVerse — photo review</title><style>
    body{font-family:Segoe UI,Arial,sans-serif;margin:24px;background:#f6f7f9;color:#0f172a}h1{margin:0 0 6px}p.note{color:#475569;max-width:760px}
    section{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:12px 16px;margin:12px 0}h3{margin:0 0 8px}h3 small{color:#64748b;font-weight:500}
    .row{display:flex;gap:10px;flex-wrap:wrap}figure{margin:0;width:230px}img{width:230px;height:140px;object-fit:cover;border-radius:8px;background:#eee}
    figcaption{font-size:11px;color:#64748b;word-break:break-all}.miss{color:#dc2626}</style></head><body>
    <h1>Photo review</h1><p class="note">Check that every photo shows the right car. To replace a wrong photo: save a better picture with the <b>same file name</b> into the <code>img/cars</code> folder (overwrite it), then refresh the website.</p>
    ${CARS.map(card).join('')}</body></html>`);

  console.log(`\n\nDone! ${Object.keys(out).length}/${jobs.size} searches have photos.`);
  if (missing.length) console.log('No photo found for: ' + missing.join(', '));
  console.log('Open img/review.html to check the car photos, then refresh the website.');
})();
