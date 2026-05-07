# KGJT EMS Dispatch Simulator

Fixed-wing EMS dispatch simulator based at KGJT (Grand Junction Regional).

This is a complete, ready-to-deploy React + Vite project. Below are three ways
to get it running, in order from easiest to most permanent.

---

## Option 1 — Run it on your iPad via the cloud (recommended, ~10 min)

This gets you a permanent URL like `kgjt-dispatch.vercel.app` that you can
"Add to Home Screen" on your iPad. It launches full-screen like a native app
and your shift data persists between sessions.

### Step 1: Get the project onto GitHub

The simplest path is to create a new GitHub repo through the web UI and drag
the project files in:

1. Go to <https://github.com/new>, create a new repository (e.g. `kgjt-dispatch`),
   leave it **public** or **private** — either works.
2. On the next page, click **"uploading an existing file"** in the
   "quick setup" box.
3. Drag every file and folder from this project into the upload area
   (`src/`, `public/`, `package.json`, `vite.config.js`, `tailwind.config.js`,
   `postcss.config.js`, `index.html`, `vercel.json`, `.gitignore`, `README.md`).
4. Click **Commit changes**.

### Step 2: Deploy to Vercel

1. Go to <https://vercel.com/signup> and sign in with your GitHub account.
2. Click **Add New… → Project**.
3. Select your `kgjt-dispatch` repository and click **Import**.
4. Vercel auto-detects Vite. Just click **Deploy**. No environment variables
   needed.
5. Wait ~30 seconds. You'll get a URL like `https://kgjt-dispatch.vercel.app`.

### Step 3: Install on your iPad

1. Open the Vercel URL in **Safari** on your iPad (must be Safari, not Chrome).
2. Tap the **Share** button (square with up-arrow).
3. Scroll down and tap **Add to Home Screen**.
4. Confirm the name (default: "KGJT Dispatch") and tap **Add**.

It now appears as an icon on your home screen. Tap to launch — it opens
full-screen with no Safari chrome, just like a native app.

### Updating later

Any time you change the code and push to the GitHub repo, Vercel auto-deploys
the new version within ~30 seconds. The home-screen app updates automatically
the next time you open it.

---

## Option 2 — Run it locally on a Mac/PC (~5 min)

If you want to run it on your computer and access it from the iPad on the
same Wi-Fi network:

```bash
# Install dependencies
npm install

# Start the dev server
npm run dev
```

The terminal will show two URLs: a `localhost` one for your computer, and a
`Network` one (e.g. `192.168.1.42:5173`). Open the Network URL in Safari on
your iPad.

This works for testing but the URL won't be reachable when you're not on the
same Wi-Fi as the computer running it.

---

## Option 3 — Try it in StackBlitz with no install (~2 min)

1. Go to <https://stackblitz.com/fork/vitejs-vite-react-jsx>
2. Replace `src/App.jsx` with the contents of `src/EmsDispatchSimulator.jsx`
3. In the bottom-right of the StackBlitz preview, click the popout button to
   open in a new tab
4. Bookmark that URL — it stays alive

Downsides: anyone with the URL can see it; the URL is ugly; can't pin to
home screen as cleanly.

---

## Tech notes

- **Persistence**: Uses `localStorage`. Shift state survives refresh; flight
  history survives indefinitely (capped at 500 records). Clearing Safari's
  data will wipe it.
- **Live weather**: Fetches METAR/TAF from `aviationweather.gov` (FAA's free
  public API, no key required).
- **Offline**: Won't work without network for the initial load. Once loaded,
  most of the app works offline; only weather fetches will fail until back
  online.
- **No backend**: Everything is client-side. No accounts, no cloud sync.
  If you wipe the device or app data, the history is gone.

## Project structure

```
.
├── index.html              # Entry HTML with iOS PWA meta tags
├── package.json            # Dependencies
├── vite.config.js          # Vite config
├── tailwind.config.js      # Tailwind config
├── postcss.config.js       # PostCSS config (for Tailwind)
├── vercel.json             # SPA routing fallback
├── public/
│   ├── icon-180.png        # iOS home screen icon
│   ├── icon-192.png        # PWA icon
│   ├── icon-512.png        # PWA icon
│   ├── favicon.png         # Browser tab icon
│   └── manifest.webmanifest # PWA manifest
└── src/
    ├── main.jsx            # React entry
    ├── EmsDispatchSimulator.jsx  # The whole app
    └── index.css           # Tailwind + iOS safe-area CSS
```
