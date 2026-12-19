# Hazel: admin

This is the **private admin** for your portfolio. Sign in, upload designs, and manage projects. The public website is the separate **hazel-portfolio** project; both share one Vercel Blob store (this app writes to it, the site reads from it).

- Create, edit, reorder, publish/unpublish and delete projects
- Drag-and-drop image upload (large photos are shrunk in your browser, then optimised on the server)
- Captions, full/half width layout per image, cover image, accent colour per project, "show on home page"
- **Site content** tab, where you edit the words and photo across your whole site, then press **Save changes**:
  - **General:** your name
  - **Home page:** the big headline (and which part of it is highlighted in colour), the small line above it, and the intro paragraph
  - **About page:** your profile photo, your About text and your services list
  - **Work page:** the page title and the line under it
  - **Contact page:** the title and intro line, your email and your Instagram, Behance and LinkedIn links

## Deploy (GitHub + Vercel)

Do this one first. It creates the shared storage.

1. Push this folder to its own GitHub repo.
2. In Vercel: **Add New → Project**, import the repo. **Framework Preset: Other.** No build settings.
3. Under **Environment Variables** add:
   - `ADMIN_PASSWORD`: your admin password (required; the admin stays locked without it)
   - `PORTFOLIO_URL`: optional, your public site's address (for example `https://hazel.vercel.app`), so the dashboard can link to it
   - `SESSION_SECRET`: optional, any long random string
4. Deploy.
5. In this project open the **Storage** tab → **Create Storage** → **Blob**. Set access to **Public** (this can't be changed later), connect it to this project, then **Redeploy**.
6. Now connect the **same store** to your portfolio project: open the store → **Projects** tab → **Connect to Project** → pick hazel-portfolio, then redeploy that project.

Open your admin URL, sign in, and add your work. It shows on the public site within about 30 seconds.

Keep the admin address to yourself. It isn't linked from the public site, search engines are told not to index it, and it's locked behind your password. You can also put it on its own domain such as `admin.yourname.com` under **Settings → Domains**.

## Run it on your computer

Needs Node.js 20+.

```bash
npm install
ADMIN_PASSWORD="choose-a-strong-password" npm start
```

Windows (PowerShell):

```powershell
npm install
$env:ADMIN_PASSWORD="choose-a-strong-password"; npm start
```

Open http://localhost:3001. Without `ADMIN_PASSWORD` the password is `changeme`. Locally, projects and images are saved in a `hazel-data` folder next to the two projects (or the folder in `HAZEL_DATA`). Run the portfolio (`npm start` there, port 3000) at the same time to see your work. Optionally set `PORTFOLIO_URL=http://localhost:3000` to get "View site" links.

## Good to know

- Vercel limits each request to 4.5 MB, so images are uploaded one at a time and photos over about 3.5 MB are resized in your browser first. Files are stored at up to 2400px wide as WebP.
- Draft projects are hidden from the site, but their text lives in the same store as everything else, so don't put anything confidential in a draft.
- The three sample projects are placeholders. Delete them once you've added your own.
- Set your real email under **Site content → Contact page** (the placeholder is `hello@example.com`).
- Your profile photo is cropped to a 4:5 portrait on the About page, so portrait photos work best. Until you add one, your logo is shown.
- Supported uploads: JPG, PNG, WebP, GIF, AVIF (export other formats as JPG or PNG first).

## Files

| Path | What it is |
|---|---|
| `public/` | The admin dashboard (`index.html`, styles, `js/admin.js`) |
| `app.js` | Login, upload and project/site API |
| `lib/storage.js` | Writes to Vercel Blob (or the local `hazel-data` folder) |
| `api/index.js`, `vercel.json` | Vercel setup |
| `server.js` | Local server for `npm start` |
