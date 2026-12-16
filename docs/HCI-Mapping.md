# AutoVerse — HCI Mapping (Viva ki tayyari)

**Project:** AutoVerse — Cars, Spare Parts & Smart Tools
**Course:** Human Computer Interaction (5th semester)
**Team:** Azhan Masood (SAP 62914) · Sheikh Saim Abdullah (SAP 63482)

Sir jab bhi kisi feature par poochein "yeh kyun hai?", to is document mein us feature ka principle aur jawab mil jayega.

---

## 1. Project ek line mein

AutoVerse ek web platform hai jahan user **65 cars** (Gulf/GCC, European, Japanese, Korean & Chinese) dekh sakta hai, **100 spare parts** khareed sakta hai jo uski apni car par fit hon, aur **smart tools** (EMI, import duty, fuel cost, car-finder quiz) use kar sakta hai. Dealer ke liye alag **admin panel** hai.

## 2. Users (Personas)

| Persona | Kaun | Kya chahta hai | AutoVerse kaise help karta hai |
|---|---|---|---|
| **Hamza, 34** | Lahore ka office worker, family man | 7-seater car, 1 crore budget, EMI par | Filters (7+ seats, price), EMI calculator, quiz |
| **Ali, 22** | Student, Corolla 2022 chalata hai | Sahi oil filter aur brake pads, sasta | My Garage + "Fits your Corolla" tags, promo code |
| **Mr. Rauf, 58** | Gulf se car mangwana chahte hain | Asaan, bade font, kam confusion | Import duty tool, font size setting, simple multi-step forms |
| **Dealer (admin)** | Showroom manager | Stock aur orders manage karna | Dashboard, inventory tables, low-stock alerts |

## 3. Nielsen ke 10 Heuristics → Features

| # | Heuristic | AutoVerse mein kahan | Viva jawab |
|---|---|---|---|
| 1 | **Visibility of system status** | Photo loading skeleton (shimmer), cart/wishlist count badges, checkout stepper (1-2-3), order tracking timeline, toasts ("Added to cart"), live EMI result, "41 parts found" count, maintenance progress bars | User ko hamesha pata hota hai ke system kya kar raha hai |
| 2 | **Match with real world** | Prices "Rs 64.5 lacs / 2.36 crore", Pakistani phone format 03XX, cities list, region flags, "GCC Specs", petrol price Rs/litre, real part numbers | Wohi zubaan aur units jo Pakistani user roz use karta hai |
| 3 | **User control & freedom** | **Undo** har remove par (cart, wishlist, compare, garage, filters clear, admin delete), Back buttons in multi-step forms, Esc se dialog band, "Skip tour", Cancel order / booking | Ghalti ho jaye to wapas aa sakte hain |
| 4 | **Consistency & standards** | Har jagah: Primary = charcoal button, Danger = red, Info = blue; ek hi card layout cars aur parts ke liye; heart = wishlist; same header/footer | User ek page seekh le to baaqi khud samajh aate hain |
| 5 | **Error prevention** | Part fitment check ("Doesn't fit your Corolla" + confirm dialog), band dinon / booked slots disabled, "Place order" checkbox ke baghair disabled, compare max 3, max price < min price disabled, stock se zyada quantity nahi, 3 saal se purani car import par warning, odometer peeche nahi ja sakta | Ghalti hone se pehle hi rok dete hain |
| 6 | **Recognition rather than recall** | Recently viewed, recent searches, My Garage (car ek dafa save), wishlist, active filter chips, breadcrumbs, filters URL mein save (back button par wapas milte hain), checkout draft save | User ko yaad nahi rakhna padta |
| 7 | **Flexibility & efficiency** | Keyboard shortcuts (`/` search, `G C`, `D`, `?`), Ctrl+K search palette, sort + filters for experts, quiz for beginners, grid/list view, per-page control, "Buy again" | Naye aur expert dono users ke liye |
| 8 | **Aesthetic & minimalist design** | Saaf white design, tabs (Overview/Specs/Build/Finance), collapsible filters, accordion FAQ, progressive disclosure | Sirf zaroori info pehle, baaqi ek click par |
| 9 | **Help users recover from errors** | Form errors field ke neeche ("Use Pakistani mobile format: 03XX-XXXXXXX"), ghalat promo par wajah, empty search par suggestions, friendly 404 page with buttons | Error batata hai kya hua aur ab kya karna hai |
| 10 | **Help & documentation** | First-visit guided tour (6 steps), FAQ with search, shortcuts list, tooltips (Genuine vs OEM), notices (GCC Specs kya hai) | Madad hamesha ek click door |

## 4. Shneiderman ke 8 Golden Rules

| Rule | Example |
|---|---|
| Strive for consistency | Same buttons, colours, card design |
| Universal usability | Dark mode, font size S/M/L, reduce animations, keyboard navigation, mobile layout |
| Informative feedback | Toasts, badges, live totals |
| **Design dialogs to yield closure** | Success screens: "Order placed! ✓", "Test drive booked! ✓" + booking code |
| Prevent errors | Fitment, disabled slots, validation |
| Permit easy reversal | Undo everywhere |
| Keep users in control | Nothing happens without user action; confirm before delete |
| Reduce short-term memory load | Review step shows everything before confirm; garage remembers car |

## 5. Laws & principles

- **Fitts's Law:** bade buttons (min 44px), "Book a test drive" sab se bada button, cart/heart icons bade touch targets, mobile par price box photo ke foran baad.
- **Hick's Law:** checkout 3 steps, test drive 4 steps — har step par kam choices; quiz ek sawal ek waqt.
- **Gestalt:** cards mein grouping (proximity), same colour = same meaning (similarity), sections ke headings.
- **Miller's Law (7±2):** nav mein 5 items, filters groups mein.
- **Affordance & signifiers:** buttons button jaise, links blue, disabled cheezein faded + line-through.
- **Mental model:** Make → Model → Year selection bilkul waise jaise mechanic poochta hai.

## 6. Accessibility (WCAG)

- Skip-to-content link, har page par `<main>` focus
- Har button/icon ka `aria-label`, toasts `aria-live`, dialogs `aria-modal` + focus trap
- Poora app keyboard se chalta hai (Tab, Enter, Esc, arrow keys gallery/palette/menu mein)
- Visible focus ring, achha colour contrast, sirf rang par depend nahi (icons + text bhi)
- Font size control, dark mode, reduce motion

## 7. Pagination & data handling

- Showroom: 6/12/24/48 per page, "Showing 1–12 of 65", Prev/Next + page numbers with "…"
- Parts aur admin tables bhi paginated; admin tables sortable (▲▼)
- Filters + sort + page sab URL mein — page refresh ya Back par state nahi khoti

## 7b. Login / Sign-up page

| Feature | HCI principle |
|---|---|
| Car intro animation (rear lights + indicator → car turns → headlights flash → login slides in) | Aesthetic design, brand identity, *system status* (lights = "system is starting") |
| **Skip intro** button, Esc key, plays only once per visit, Replay button | User control & freedom, efficiency of use |
| Reduce-motion setting turns the animation off | Accessibility (vestibular disorders) |
| Continue with Google (one click) | Efficiency, recognition over recall (no new password) |
| Show/hide password (eye), Caps Lock warning | Error prevention |
| Password strength meter + live checklist | Visibility of system status, help users recover |
| "No account found — Create one with this email?" / "Account exists — Sign in instead" | Help users recover from errors (error message gives the next step) |
| 5 wrong tries → 30 s pause with countdown text | Security + clear error message |
| Continue as guest | User control (login not forced to browse) |
| Name auto-filled in checkout & test-drive forms | Reduce memory load |
| Avatar with initials / Google photo in header | Visibility of system status (who is signed in) |

## 7c. AI features (Smart search + AutoBot)

| Feature | HCI principle | Viva jawab |
|---|---|---|
| Smart search: “7 seater hybrid under 1 crore” → filters | **Match with the real world**, natural language | User apni zubaan mein likhta hai, filters khud lag jate hain |
| “Smart search understood: Under Rs 1 crore · 7+ seats · Hybrid” chips | **Visibility of system status**, transparency of AI | AI kya samjha, user ko saaf dikhta hai — ghalat samjha to chip hata do |
| Roman Urdu samajhta hai (“sasti japani gaari 50 lakh tak”) | Universal usability | Pakistani users ki asli zubaan |
| Chip remove / Clear → normal filters | User control & freedom | AI ka faisla aakhri nahi, user override kar sakta hai |
| AutoBot chat with suggestion chips | Recognition rather than recall, help & documentation | Naya user sochta nahi kya poochun — chips se shuru |
| Answers show clickable car/part cards + “Add to cart” | Efficiency, fewer steps | Jawab se seedha action |
| Comparison table with green “better” cells | Aesthetic design, Gestalt similarity | Ek nazar mein farq |
| “Couldn’t reach Claude — answering offline” | Error recovery, graceful degradation | Internet na ho to bhi kaam karta hai, wajah bhi batata hai |
| Typing dots + live streaming text | Visibility of system status | User ko pata hai jawab aa raha hai |
| Mode label “Offline mode / Claude AI” | Visibility of system status, honesty | User ko pata hai jawab kahan se aa raha hai |
| New chat (with Undo), Esc to close | User control & freedom | |
| Full-screen chat on mobile | Responsive design, Fitts’s law | |

**Viva sawal: “AI kaise kaam karta hai?”**
1. *Offline mode:* rule-based NLP — sentence ke words (budget, seats, fuel, region, part names, car models) pehchan kar hamare data se filter karta hai. Internet ki zaroorat nahi.
2. *Claude AI mode:* hamari 65 cars aur 100 parts ki list Claude ko system prompt mein jati hai; Claude sirf inhi mein se recommend karta hai aur jawab mein `[[car:id]]` tags likhta hai jo app clickable cards bana deti hai.

## 8. Feature list (demo ke liye order)

1. Home → tour → search palette (`/`)
2. Showroom → region tab GCC → filters → sort → list view → pagination
3. **GMC Terrain 2014 SLT** detail → gallery → inspection report → finance → build & price
4. Compare 3 cars → "Only show differences"
5. Test drive booking (4 steps) → calendar file → My test drives
6. Parts → My car = Corolla 2022 → "Fits" tags → add non-fitting part → warning
7. Cart → promo AUTO10 → checkout → order tracking
8. Smart tools → EMI chart, import duty (Terrain = not allowed warning), quiz
9. My Garage → maintenance tracker → mark done → Undo
10. Settings → dark mode, currency SAR, font size, AI assistant
12. **Ask AI** → “family car under 1 crore” → “Corolla vs Civic” → “brake pads for corolla 2020”
13. Showroom ✨ box → “sasti japani gaari 50 lakh tak”
11. Dealer panel → dashboard charts → inventory edit → order status

## 9. Possible viva sawal

- **Backend kyun nahi?** Course HCI ka hai; focus interface par hai. Data browser ke localStorage mein save hota hai, is liye sab kuch asli app ki tarah chalta hai (refresh ke baad bhi).
- **Photos kahan se?** Wikimedia Commons (free licence) se live load hoti hain; photo par mouse le jayein to photographer ka naam dikhta hai.
- **Prices?** December 2026 ke andaazan market prices; GCC cars SAR mein, European EUR mein, baaqi PKR mein — app user ki currency mein convert karti hai.
- **Undo kyun, confirm kyun nahi?** Chhoti/reversible actions par Undo (fast), bari/irreversible (order cancel, reset, delete) par confirm dialog.
