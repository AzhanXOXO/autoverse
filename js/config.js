/* =========================================================
   AutoVerse — settings you can change
   ========================================================= */
var APP_CONFIG = {
  /* Google sign-in:
     1. Go to https://console.cloud.google.com → APIs & Services → Credentials
     2. Create credentials → OAuth client ID → "Web application"
     3. Authorised JavaScript origins: http://localhost:5173
     4. Copy the Client ID (ends with .apps.googleusercontent.com) and paste it below.
     (Easier: click "Continue with Google" on the login page and paste it there — it is saved in the browser.)
     Google sign-in only works when the site is opened from http://localhost:5173
     (not by double-clicking index.html). */
  GOOGLE_CLIENT_ID: '',

  /* Google Gemini AI for the AutoBot assistant and dealer AI tools:
     1. Go to https://aistudio.google.com/app/apikey → "Create API key" (free)
     2. Paste the key below — or, easier, paste it in the website:
        Settings → AI assistant → "Google Gemini API key".
     Leave GEMINI_MODEL empty to pick the best available model automatically.
     Tip: to keep the key off GitHub, put it in js/config.local.js instead:
       APP_CONFIG.GEMINI_API_KEY = 'your-key';
     (that file is listed in .gitignore). Note: a key in the browser is visible to anyone who opens the site,
     so only do this for a class demo on your own laptop. */
  GEMINI_API_KEY: '',
  GEMINI_MODEL: '',
};
