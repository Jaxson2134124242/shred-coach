# ⚡ Shred Coach — get it on your iPhone

Shred Coach is a PWA (progressive web app): once it's on the web, you add it to your
home screen and it behaves like a real app — its own icon, fullscreen, works offline,
all data stored on your phone.

## Step 1 — Put it online (one time, ~5 minutes, free)

Easiest path: **GitHub Pages**.

1. Go to github.com and create a free account (or sign in).
2. Click **New repository** → name it `shred-coach` → Public → Create.
3. On the repo page, click **uploading an existing file** and drag in ALL the files
   from this folder (`index.html`, `app.js`, `coach.js`, `foods.js`, `guardrails.js`,
   `manifest.webmanifest`, `sw.js`, `icon-180.png`, `icon-512.png`). Commit.
4. Repo **Settings → Pages** → Source: "Deploy from a branch" → Branch: `main`, folder `/ (root)` → Save.
5. Wait ~1 minute. Your app is live at
   `https://YOURUSERNAME.github.io/shred-coach/`

(Netlify Drop — drop the folder at app.netlify.com/drop — works too.)

## Step 2 — Install on the iPhone

1. Open that URL in **Safari** (must be Safari).
2. Tap the **Share** button (square with arrow).
3. Tap **Add to Home Screen** → **Add**.
4. Open it from the home screen icon. Done — it runs fullscreen and offline.

## Daily use

- **Morning:** enter the 4 Whoop numbers + weight (same scale, same conditions).
- **All day:** type food in plain English on the Log tab ("6 eggs, 2 bacon, toast").
- **Today tab:** targets, training call, trend read, what to eat next, coach note.

## Important

- **Data lives on your phone only.** Export a JSON backup weekly from Settings.
  Deleting the app or clearing Safari website data erases history.
- The floors (1,700 kcal min, 145g protein, 8% body-fat stop, rest on red recovery)
  are hard-coded in `guardrails.js` on purpose.
- v2 (live Whoop API) plugs into the data layer without touching the coaching logic.
