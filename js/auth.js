/* =========================================================
   AutoVerse — accounts: sign in, create account, Google sign-in,
   plus the login page with the car "turn-around" intro animation.
   Accounts are stored in this browser only (frontend demo).
   ========================================================= */

const Auth = {
  user() { return Store.get('user', null); },
  users() { return Store.get('users', []); },
  async hash(s) {
    const txt = 'autoverse::' + s;
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 0; for (const ch of txt) h = (h * 31 + ch.charCodeAt(0)) | 0; return 'x' + h;
  },
  find(email) { return this.users().find((u) => u.email === email.trim().toLowerCase()); },
  async signup({ name, email, password }) {
    email = email.trim().toLowerCase();
    if (this.find(email)) return { error: 'exists' };
    const u = { name: name.trim(), email, pass: await this.hash(password), provider: 'email', since: Date.now() };
    Store.set('users', [...this.users(), u]);
    this.start(u);
    return { ok: true };
  },
  async login(email, password) {
    const lock = Store.get('authLock', { n: 0, until: 0 });
    if (lock.until > Date.now()) return { error: 'locked', wait: Math.ceil((lock.until - Date.now()) / 1000) };
    const u = this.find(email);
    if (!u) return { error: 'nouser' };
    if (u.provider === 'google' && !u.pass) return { error: 'google' };
    if (u.pass !== (await this.hash(password))) {
      const n = lock.n + 1;
      Store.set('authLock', n >= 5 ? { n: 0, until: Date.now() + 30000 } : { n, until: 0 });
      return { error: n >= 5 ? 'locked' : 'wrong', left: 5 - n, wait: 30 };
    }
    Store.set('authLock', { n: 0, until: 0 });
    this.start(u);
    return { ok: true };
  },
  google(credential) {
    // Google returns a signed JWT; the middle part holds the profile (name, email, photo)
    const part = credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const p = JSON.parse(decodeURIComponent(escape(atob(part))));
    let u = this.find(p.email);
    if (!u) { u = { name: p.name, email: p.email.toLowerCase(), picture: p.picture, provider: 'google', since: Date.now() }; Store.set('users', [...this.users(), u]); }
    else if (p.picture) { u.picture = p.picture; Store.set('users', this.users().map((x) => (x.email === u.email ? u : x))); }
    this.start(u);
  },
  start(u) { const { pass, ...pub } = u; Store.set('user', pub); },
  logout() {
    const u = this.user();
    Store.set('user', null);
    if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect();
    toast(`Signed out. See you soon${u ? ', ' + esc(u.name.split(' ')[0]) : ''}!`, { type: 'info', action: { label: 'Sign in', fn: () => Router.go('/login') } });
    Router.resolve();
  },
  avatar(u, size = 32) {
    if (!u) return icon('user');
    if (u.picture) return `<img src="${esc(u.picture)}" alt="" referrerpolicy="no-referrer" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover">`;
    const ini = u.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
    return `<span class="avatar" style="width:${size}px;height:${size}px;font-size:${size * 0.4}px;background:var(--ink);color:var(--ink-text)">${esc(ini)}</span>`;
  },
};

/* ---------------- Login page ---------------- */
Pages.login = (p, q) => {
  if (Auth.user() && !q.switch) { Router.go(q.next || '/'); return; }
  const tab = q.tab === 'signup' ? 'signup' : 'signin';
  const reduce = settings().motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gClientId = (APP_CONFIG.GOOGLE_CLIENT_ID || localStorage.getItem('av_google_client_id') || '').trim();
  const gReady = !!gClientId;
  const gLogo = `<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

  const main = render(`
  <div class="auth-screen ready${reduce ? '' : ' enter'}" id="authScreen">
    <section class="auth-stage" id="stage" aria-label="AutoVerse">
      <div class="auth-photo" role="img" aria-label="White Mercedes-AMG GT with its headlights on at night"></div>
      <div class="auth-shade"></div>
      <a href="#/" class="logo on-dark stage-brand" aria-label="AutoVerse home">${brandLogo()}</a>
      <div class="stage-copy">
        <span class="stage-kicker">Premium cars · Genuine parts</span>
        <h2>Drive into your <br>next car.</h2>
        <p>Sign in to save your garage, track orders and book test drives in a minute.</p>
        <ul><li>${icon('car', 16)} ${DB.cars.length} cars from 4 regions</li><li>${icon('check', 16)} Parts checked to fit</li><li>${icon('calendar', 16)} 1-minute test drives</li></ul>
      </div>
      <a class="photo-credit" href="https://unsplash.com/photos/0OarHS0Fcos" target="_blank" rel="noopener">Photo: Rana Singh / Unsplash</a>
    </section>

    <section class="auth-panel" aria-label="Sign in or create an account">
      <div class="auth-card">
        <a href="#${esc(q.next || '/')}" class="link-btn small auth-back">${icon('chevronL', 15)} Back to store</a>
        <h1 id="authTitle">${tab === 'signup' ? 'Create your account' : 'Welcome back'}</h1>
        <p class="muted" id="authSub">${tab === 'signup' ? 'It takes less than a minute.' : 'Sign in to continue to AutoVerse.'}</p>
        <div class="seg auth-tabs" role="tablist" aria-label="Sign in or sign up">
          <button role="tab" data-atab="signin" aria-selected="${tab === 'signin'}" aria-pressed="${tab === 'signin'}">Sign in</button>
          <button role="tab" data-atab="signup" aria-selected="${tab === 'signup'}" aria-pressed="${tab === 'signup'}">Create account</button>
        </div>
        <div class="g-wrap">${gReady ? '<div id="gBtn" class="g-btn-host"></div>' : `<button class="btn btn-outline btn-block btn-lg g-btn" id="gFallback">${gLogo} Continue with Google</button>`}</div>
        <div class="or"><span>or with email</span></div>
        <div class="notice danger hide" id="authErr" role="alert"></div>

        <form id="fSignin" class="${tab === 'signin' ? '' : 'hide'}" novalidate>
          ${field('siEmail', 'Email', `<input id="siEmail" type="email" data-valid="email" autocomplete="email" value="${esc(q.email || '')}" placeholder="you@example.com">`)}
          <div class="field"><div class="row between"><label for="siPass">Password</label><button type="button" class="link-btn small" id="forgot">Forgot password?</button></div>
            <div class="pass-wrap"><input id="siPass" type="password" data-valid="required" autocomplete="current-password"><button type="button" class="icon-btn pass-eye" aria-label="Show password" data-eye="siPass">${icon('eye', 18)}</button></div>
            <small class="field-err" id="siPass-err"></small><small class="caps hide">${icon('alert', 13)} Caps Lock is on</small></div>
          <label class="check"><input type="checkbox" id="siRemember" checked> Keep me signed in</label>
          <button class="btn btn-primary btn-lg btn-block" type="submit" style="margin-top:12px">Sign in</button>
        </form>

        <form id="fSignup" class="${tab === 'signup' ? '' : 'hide'}" novalidate>
          ${field('suName', 'Full name', '<input id="suName" data-valid="name" autocomplete="name" placeholder="e.g. Azhan Masood">')}
          ${field('suEmail', 'Email', `<input id="suEmail" type="email" data-valid="email" autocomplete="email" value="${esc(q.email || '')}" placeholder="you@example.com">`)}
          <div class="field"><label for="suPass">Password</label>
            <div class="pass-wrap"><input id="suPass" type="password" autocomplete="new-password" aria-describedby="pwRules"><button type="button" class="icon-btn pass-eye" aria-label="Show password" data-eye="suPass">${icon('eye', 18)}</button></div>
            <div class="pw-meter" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
            <ul class="pw-rules" id="pwRules"><li data-r="len">At least 8 characters</li><li data-r="num">A number</li><li data-r="up">An uppercase letter</li><li data-r="sym">A symbol (e.g. ! @ #)</li></ul>
            <small class="field-err" id="suPass-err"></small><small class="caps hide">${icon('alert', 13)} Caps Lock is on</small></div>
          ${field('suPass2', 'Confirm password', '<input id="suPass2" type="password" autocomplete="new-password">')}
          <label class="check"><input type="checkbox" id="suTerms"> I agree to the terms and privacy policy</label>
          <small class="field-err" id="suTerms-err"></small>
          <button class="btn btn-primary btn-lg btn-block" type="submit" style="margin-top:12px">Create account</button>
        </form>

        <p class="small muted auth-foot">Just looking? <a href="#${esc(q.next || '/')}" id="guest">Continue as guest →</a><br><span class="tiny">${icon('lock', 12)} Demo app — accounts are stored only in this browser.</span></p>
      </div>
    </section>
  </div>`, tab === 'signup' ? 'Create account' : 'Sign in');

  const screen = $('#authScreen', main);
  const err = $('#authErr', main);
  const showErr = (html) => { err.innerHTML = `${icon('alert')}<div>${html}</div>`; err.classList.remove('hide'); };
  const clearErr = () => err.classList.add('hide');
  const done = () => { toast(`Welcome${Auth.user() ? ', <b>' + esc(Auth.user().name.split(' ')[0]) + '</b>' : ''}! You’re signed in.`); Router.go(q.next || '/'); };

  /* ----- Smooth entrance: photo fades in with a slow zoom, then the form slides in ----- */
  if (!reduce) { void screen.offsetWidth; setTimeout(() => screen.classList.add('in'), 30); } // timer (not rAF) so it also runs in a background tab
  if (!q.email) setTimeout(() => { const f = $(tab === 'signup' ? '#suName' : '#siEmail', main); f && f.offsetParent && f.focus({ preventScroll: true }); }, reduce ? 0 : 650);

  /* ----- Tabs ----- */
  const setTab = (t) => {
    $$('[data-atab]', main).forEach((b) => { b.setAttribute('aria-selected', b.dataset.atab === t); b.setAttribute('aria-pressed', b.dataset.atab === t); });
    $('#fSignin', main).classList.toggle('hide', t !== 'signin');
    $('#fSignup', main).classList.toggle('hide', t !== 'signup');
    $('#authTitle', main).textContent = t === 'signup' ? 'Create your account' : 'Welcome back';
    $('#authSub', main).textContent = t === 'signup' ? 'It takes less than a minute.' : 'Sign in to continue to AutoVerse.';
    document.title = (t === 'signup' ? 'Create account' : 'Sign in') + ' · AutoVerse';
    history.replaceState(null, '', '#/login' + qs({ ...q, tab: t === 'signup' ? 'signup' : '', email: '' }));
    clearErr();
    setTimeout(() => $(t === 'signup' ? '#suName' : '#siEmail', main).focus(), 30);
  };
  $$('[data-atab]', main).forEach((b) => (b.onclick = () => setTab(b.dataset.atab)));

  /* ----- Show / hide password + Caps Lock warning ----- */
  $$('[data-eye]', main).forEach((b) => (b.onclick = () => {
    const i = $('#' + b.dataset.eye, main); const show = i.type === 'password';
    i.type = show ? 'text' : 'password'; b.innerHTML = icon(show ? 'eyeOff' : 'eye', 18); b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); i.focus();
  }));
  $$('input[type=password]', main).forEach((i) => i.addEventListener('keyup', (e) => { const c = i.closest('.field')?.querySelector('.caps'); if (c && e.getModifierState) c.classList.toggle('hide', !e.getModifierState('CapsLock')); }));

  /* ----- Sign in ----- */
  const fi = $('#fSignin', main); liveValidate(fi);
  fi.onsubmit = async (e) => {
    e.preventDefault(); clearErr();
    if (!validateAll(fi)) return;
    const btn = $('button[type=submit]', fi); btn.disabled = true; btn.textContent = 'Signing in…';
    const email = $('#siEmail', main).value;
    const r = await Auth.login(email, $('#siPass', main).value);
    btn.disabled = false; btn.textContent = 'Sign in';
    if (r.ok) return done();
    if (r.error === 'nouser') showErr(`No account found for <b>${esc(email)}</b>. <button class="link-btn" id="goSignup">Create an account</button> with this email?`);
    else if (r.error === 'wrong') showErr(`Wrong password. ${r.left <= 2 ? `<b>${r.left} attempt${r.left === 1 ? '' : 's'} left</b> before a short pause.` : 'Please try again.'} <button class="link-btn" id="forgot2">Forgot password?</button>`);
    else if (r.error === 'locked') showErr(`Too many wrong tries. For your safety please wait <b>${r.wait} seconds</b> and try again.`);
    else if (r.error === 'google') showErr('This account uses Google. Please press <b>Continue with Google</b> above.');
    const gs = $('#goSignup', main); if (gs) gs.onclick = () => { setTab('signup'); $('#suEmail', main).value = email; };
    const f2 = $('#forgot2', main); if (f2) f2.onclick = () => $('#forgot', main).click();
    if (r.error === 'wrong') { $('#siPass', main).select(); }
  };

  /* ----- Create account ----- */
  const fu = $('#fSignup', main); liveValidate(fu);
  const pw = $('#suPass', main), pw2 = $('#suPass2', main);
  const rules = (v) => ({ len: v.length >= 8, num: /\d/.test(v), up: /[A-Z]/.test(v), sym: /[^A-Za-z0-9]/.test(v) });
  pw.oninput = () => {
    const r = rules(pw.value), score = Object.values(r).filter(Boolean).length;
    $$('.pw-rules li', fu).forEach((li) => li.classList.toggle('ok', r[li.dataset.r]));
    const m = $('.pw-meter', fu); m.dataset.score = pw.value ? score : 0;
    m.title = ['', 'Weak', 'Fair', 'Good', 'Strong'][score];
    if (pw2.value) checkMatch();
  };
  const checkMatch = () => {
    const ok = pw2.value === pw.value;
    const f = pw2.closest('.field'); f.classList.toggle('has-error', !ok); f.classList.toggle('is-valid', ok && !!pw2.value);
    $('#suPass2-err', fu).textContent = ok ? '' : 'Passwords don’t match.';
    return ok;
  };
  pw2.oninput = checkMatch;
  fu.onsubmit = async (e) => {
    e.preventDefault(); clearErr();
    let ok = validateAll(fu);
    const r = rules(pw.value);
    const pwOk = r.len && r.num;
    $('#suPass-err', fu).textContent = pwOk ? '' : 'Use at least 8 characters including a number.';
    pw.closest('.field').classList.toggle('has-error', !pwOk);
    const match = checkMatch() && !!pw2.value;
    if (!pw2.value) $('#suPass2-err', fu).textContent = 'Please type the password again.';
    const terms = $('#suTerms', main).checked;
    $('#suTerms-err', fu).textContent = terms ? '' : 'Please accept the terms to continue.';
    if (!ok || !pwOk || !match || !terms) { if (ok && !pwOk) pw.focus(); return; }
    const res = await Auth.signup({ name: $('#suName', main).value, email: $('#suEmail', main).value, password: pw.value });
    if (res.error === 'exists') {
      const email = $('#suEmail', main).value;
      showErr(`An account with <b>${esc(email)}</b> already exists. <button class="link-btn" id="goSignin">Sign in instead</button>`);
      $('#goSignin', main).onclick = () => { setTab('signin'); $('#siEmail', main).value = email; $('#siPass', main).focus(); };
      return;
    }
    done();
  };

  /* ----- Forgot password (demo) ----- */
  $('#forgot', main).onclick = () => {
    const el = Modal.open({ title: 'Reset your password', size: 'sm',
      body: `<p class="muted small">Enter the email you signed up with. We’ll send a link to choose a new password.</p>${field('fpEmail', 'Email', `<input id="fpEmail" type="email" data-valid="email" value="${esc($('#siEmail', main).value)}">`)}`,
      footer: '<button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-primary" data-ok>Send reset link</button>' });
    liveValidate(el);
    $('[data-x]', el).onclick = () => Modal.close();
    $('[data-ok]', el).onclick = () => { if (!validateAll(el)) return; const em = $('#fpEmail', el).value; Modal.close(); toast(`If an account exists for <b>${esc(em)}</b>, a reset link is on its way. (Demo: no email is sent.)`, { type: 'info', timeout: 7000 }); };
  };

  /* ----- Google sign-in ----- */
  if (gReady) {
    const initGoogle = () => {
      if (!window.google || !google.accounts) return;
      google.accounts.id.initialize({ client_id: gClientId, callback: (resp) => { try { Auth.google(resp.credential); done(); } catch (e) { showErr('Google sign-in failed. Please try again.'); } }, ux_mode: 'popup' });
      const host = $('#gBtn', main); if (!host) return;
      google.accounts.id.renderButton(host, { theme: document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text: tab === 'signup' ? 'signup_with' : 'continue_with', width: Math.min(400, host.offsetWidth || 360) });
    };
    if (window.google && google.accounts) initGoogle();
    else if (location.protocol === 'file:') $('#gBtn', main).innerHTML = `<div class="notice warn small">${icon('info')}<div>Google sign-in needs the site to run from <b>http://localhost:5173</b> (see README), not from a double-clicked file.</div></div>`;
    else {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = initGoogle;
      s.onerror = () => ($('#gBtn', main).innerHTML = `<div class="notice warn small">${icon('alert')}<div>Couldn’t reach Google — check your internet connection, or sign in with email below.</div></div>`);
      document.head.appendChild(s);
    }
  } else {
    /* One-time setup right inside the site: paste the Google Client ID, no file editing needed */
    $('#gFallback', main).onclick = () => {
      const origin = location.origin;
      const el = Modal.open({ title: 'Turn on Google sign-in (one-time setup)',
        body: `<ol class="g-steps small">
            <li>Open <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener">Google Cloud → Credentials</a> and sign in with your Google account.</li>
            <li>If asked, create a project (any name, e.g. <b>AutoVerse</b>) and fill the <b>OAuth consent screen</b> (app name + your email, type <b>External</b>).</li>
            <li>Click <b>Create credentials → OAuth client ID</b> → type <b>Web application</b>.</li>
            <li>Under <b>Authorised JavaScript origins</b> add <code>${esc(origin)}</code> <button type="button" class="link-btn small" id="gCopy">Copy</button> and press <b>Create</b>.</li>
            <li>Copy the <b>Client ID</b> and paste it below.</li></ol>
          ${field('gId', 'Google Client ID', '<input id="gId" placeholder="1234…apps.googleusercontent.com" autocomplete="off" spellcheck="false">')}
          <p class="muted small">Saved only in this browser. Until then you can sign up with email.</p>`,
        footer: '<button class="btn btn-ghost" data-email>Use email instead</button><button class="btn btn-primary" data-ok>Save &amp; turn on</button>' });
      $('#gCopy', el).onclick = () => navigator.clipboard?.writeText(origin).then(() => toast('Copied ' + esc(origin), { type: 'success' }));
      $('[data-email]', el).onclick = () => { Modal.close(); setTab('signup'); };
      $('[data-ok]', el).onclick = () => {
        const v = $('#gId', el).value.trim(), err = $('#gId-err', el);
        if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) { err.textContent = 'That doesn’t look like a Client ID — it ends with .apps.googleusercontent.com'; $('#gId', el).closest('.field').classList.add('has-error'); $('#gId', el).focus(); return; }
        localStorage.setItem('av_google_client_id', v); Modal.close();
        toast('Google sign-in is on. Click “Continue with Google”.', { type: 'success' });
        Router.resolve();
      };
    };
  }
};
