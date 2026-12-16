# AutoVerse — Cars, Spare Parts & Smart Tools

HCI semester project by **Azhan Masood (62914)** and **Sheikh Saim Abdullah (63482)**.

Frontend-only web app (HTML + CSS + JavaScript, no build step, no backend).
All user data (cart, garage, orders, bookings…) is saved in the browser's localStorage.

## How to run

**Option 1 (easiest):** double-click `index.html` — it opens in your browser.

**Option 2 (recommended for the demo):** run a tiny local server in this folder:

```
python -m http.server 5173
```

then open http://localhost:5173

An **internet connection is needed** for: spare-part photos (Wikimedia Commons), charts (Chart.js), the showrooms map (Leaflet/OpenStreetMap) and the Inter font. Without internet the app still works and shows neat placeholders.

## Car & part photos

**Car photos are already included** (`img/cars/`, listed in `js/data/images.js`), so they show even without internet.
Every car's photos were hand-checked: the right model and generation, outside view only, no people in the picture.
They come from Wikimedia Commons (free licences); the photographer is credited under the photo on each car page.

To also save the **spare-part** photos offline (optional, needs internet and Node.js 18+):

```
node tools/download-images.js
```

This keeps the hand-picked car photos and only adds part/garage photos. To change a car's photo, save a
better picture with the **same file name** into `img/cars/` (for example `img/cars/toyota-camry-2025-1.jpg`).

## Google sign-in (optional)

1. Open https://console.cloud.google.com → create a project → **APIs & Services → Credentials**
2. **Create credentials → OAuth client ID** → type *Web application*
   (if asked, fill the *OAuth consent screen* first: External, app name AutoVerse, your email)
3. Under **Authorised JavaScript origins** add `http://localhost:5173`
4. Copy the **Client ID** into `js/config.js` → `GOOGLE_CLIENT_ID: '...'`
5. Run the site with `python -m http.server 5173` and open http://localhost:5173/#/login

Email sign-up / sign-in works without any setup.

## AI features

- **Smart search** — type a sentence like `7 seater hybrid under 1 crore` or `sasti japani gaari 50 lakh tak`
  in the showroom's ✨ box, the home search or the search palette (`/`). It turns the sentence into filters. Works offline.
- **AutoBot (AI assistant)** — the **Ask AI** button (bottom right). Suggests cars, compares two cars,
  finds parts that fit your car, works out EMI and tells you when service is due.
  - *Offline mode* (default): answers from the store's own data, no internet or key needed.
  - *Gemini AI mode* (free): get a key at https://aistudio.google.com/app/apikey → **Create API key**.
    Then Settings → AI assistant → paste it in **Google Gemini API key** → **Save Gemini key**
    (it tests the connection by itself). The best available Gemini model is picked automatically.
    You can also create `js/config.local.js` with `APP_CONFIG.GEMINI_API_KEY = 'your-key';` (this file is in `.gitignore`, so the key never goes to GitHub).
  - *Claude AI mode*: Settings → AI assistant → "Use Claude instead" → paste an Anthropic API key.
  - Keys are stored only in this browser — fine for a demo, never put them on a public website.
    If the AI can't be reached (no internet, wrong key, free limit), AutoBot says why and answers in offline mode.
- **Dealer panel** — AI business insights, 14-day sales chart, best sellers, featured-car star,
  bulk price change (with undo), "Write with AI" car descriptions, order search/filters/details,
  customers list with history, promo codes (create, pause, expiry), activity log and CSV export (opens in Excel).

## Languages (English, اردو, 日本語)

- Pick a language from the globe button in the header, or in Settings → Language. The choice is remembered.
- **Urdu** uses the Nastaliq font and a right-to-left layout; **Japanese** uses Noto Sans JP.
- Car names, part numbers and prices stay in English letters so they match real listings.
- With Gemini or Claude switched on, **AutoBot replies in the chosen language** (Urdu script or Japanese).
- All translations live in `js/i18n.js` — add a line there to translate a new phrase.

## Login page photo

The login page uses a full-height photo (`img/login.jpg`, white Mercedes-AMG GT at night,
photo by Rana Singh on Unsplash — free Unsplash licence). Replace that file to change the picture.

**Google sign-in:** click "Continue with Google" on the login page and follow the 5 steps to paste
your free Google Client ID (saved in the browser), or put it in `GOOGLE_CLIENT_ID` in `js/config.js`.

## Folder structure

```
index.html            page shell
css/style.css         design system (light theme + dark mode)
js/data/cars.js       65 cars, 6 showrooms, configurator packages
js/data/parts.js      100 spare parts + categories
js/core.js            storage, router, images, toasts, modals, pagination, icons
js/state.js           cart, wishlist, compare, garage, orders, fitment logic, cards
js/pages-*.js         pages (home, cars, parts, account, tools, admin)
js/smart.js           smart search (sentence → filters)
js/assistant.js       AutoBot chat: offline brain + Gemini / Claude AI
js/auth.js            login, sign-up, Google sign-in, intro timeline
js/config.js          Google Client ID + options
js/config.local.js    your private API key (not uploaded to GitHub)
js/i18n.js            languages: English, Urdu, Japanese
js/data/images.js     list of downloaded photos (filled by the tool)
tools/                photo download script
js/app.js             header, search palette, guided tour, shortcuts, routes
docs/HCI-Mapping.md   every feature mapped to HCI principles (viva notes)
```

## Demo tips

- Promo codes: `AUTO10` (10%), `HCI2026` (15%) — dealers can add more in Dealer panel → Promo codes
- Dealer panel: account menu → Dealer panel → "Enter as demo dealer"
- Settings → "Reset demo data" brings everything back to the start
- Keyboard: `/` search · `D` dark mode · `G` then `C` cars · `?` shortcuts
