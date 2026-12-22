# Hazel: public portfolio site

This is the **public website** that visitors see: Home (hero, services and skills), Projects, project pages, About and Contact. It is read-only and contains no admin or upload code.

Your designs are added from the separate **hazel-admin** project. Both projects use the same MongoDB database: the admin writes to it, this site reads from it.

- Black & white with six accent colours, light/dark toggle, hamburger menu on mobile, fully responsive
- Until you save something in the admin, the site shows three sample projects
- Everything on the site (menu, hero, services, skills, About, page titles, contact details and footer) is edited from the admin's **Site content** tab

## Deploy (GitHub + Vercel)

Do the admin first (see its README), because it explains how to create the MongoDB database. Then:

1. Push this folder to its own GitHub repo.
2. In Vercel: **Add New → Project**, import the repo. **Framework Preset: Other.** No build settings.
3. Under **Environment Variables** add `MONGODB_URI` with **the same connection string** you used for the admin (and `MONGODB_DB` too if you set it there).
4. Deploy.

That's it. Anything you publish in the admin now appears here within about 30 seconds. Until you save something, the site shows the sample projects and the default wording.

Add your own domain under **Settings → Domains**.

## Run it on your computer

Needs Node.js 20+.

```bash
npm install
npm start
```

Open http://localhost:3000. Locally it reads the files the admin saves into a `hazel-data` folder next to the two projects (or the folder in the `HAZEL_DATA` environment variable), or your database if you set `MONGODB_URI`. Run the admin at the same time to add work.

## Files

| Path | What it is |
|---|---|
| `public/` | The website: HTML, CSS, JS, logo (`public/assets/`) |
| `app.js` | Read-only API that serves projects, site text and uploaded images |
| `lib/site.js` | The site content model and defaults (same file as in the admin) |
| `lib/storage.js` | Reads from MongoDB (or the local `hazel-data` folder) |
| `api/index.js`, `vercel.json` | Vercel setup |
| `server.js` | Local server for `npm start` |
