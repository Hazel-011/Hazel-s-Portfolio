# Hazel: public portfolio site

This is the **public website** that visitors see: Home, Work, project pages, About and Contact. It is read-only and contains no admin or upload code.

Your designs are added from the separate **hazel-admin** project. Both projects share one Vercel Blob store: the admin writes to it, this site reads from it.

- Black & white with six accent colours, light/dark toggle, hamburger menu on mobile, fully responsive
- Until you save something in the admin, the site shows three sample projects
- The headline, intro, About text, profile photo, page titles and contact details are all edited from the admin's **Site content** tab

## Deploy (GitHub + Vercel)

Do the admin first (see its README), because it creates the shared storage. Then:

1. Push this folder to its own GitHub repo.
2. In Vercel: **Add New → Project**, import the repo. **Framework Preset: Other.** No build settings, no environment variables needed.
3. Deploy.
4. Open your **Blob store** in Vercel (Storage tab) → **Projects** tab → **Connect to Project** → pick this project (all environments). Then **Redeploy** this project.

That's it. Anything you publish in the admin now appears here within about 30 seconds.

Add your own domain under **Settings → Domains**.

## Run it on your computer

Needs Node.js 20+.

```bash
npm install
npm start
```

Open http://localhost:3000. Locally it reads the files the admin saves into a `hazel-data` folder next to the two projects (or the folder in the `HAZEL_DATA` environment variable). Run the admin at the same time to add work.

## Files

| Path | What it is |
|---|---|
| `public/` | The website: HTML, CSS, JS, logo (`public/assets/`) |
| `app.js` | Read-only API that serves projects and site text |
| `lib/storage.js` | Reads from Vercel Blob (or the local `hazel-data` folder) |
| `api/index.js`, `vercel.json` | Vercel setup |
| `server.js` | Local server for `npm start` |
