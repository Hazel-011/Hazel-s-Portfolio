# Hazel: admin

This is the **private admin** for your portfolio. Sign in and edit almost everything on your site without touching code. The public website is the separate **hazel-portfolio** project. Both use the same **MongoDB** database: this app writes to it, the site reads from it.

## What you can edit

**Projects tab:** add, edit, reorder (drag or arrows), publish/unpublish and delete projects. Each has a title, client, year, category, a rich-text description (bold, italic, links, lists), accent colour, cover image and a gallery with captions and full/half layout.

**Site content tab** (sections along the top, one **Save changes** button):

| Section | What it controls |
|---|---|
| Navigation | Your name, and the menu links (label, where it goes, order, add/remove) |
| Home page | Eyebrow line, headline (and the word coloured), intro, hero buttons, hero image, the coloured highlight card |
| Services | Section title and intro, and each service: title, description, colour, icon. Add, delete, drag to reorder |
| Skills | Section title and intro, and the skills list. One list feeding both Home and About |
| About page | Heading, About photo, your story (rich text), pull quote, closing banner |
| Projects page | Page title and the line under it |
| Contact | Title, intro, email, phone, location, social links (add/remove/reorder) |
| Footer | Footer text |

Unsaved changes are flagged, and the browser warns you before you leave the page. Saved changes appear on the live site within about 30 seconds.

## Deploy (GitHub + Vercel)

Do this one first.

1. **Create a MongoDB database.** The free MongoDB Atlas tier is enough.
   - At cloud.mongodb.com create a free cluster, then **Database Access** → add a user with a password.
   - **Network Access** → **Add IP Address** → **Allow access from anywhere** (`0.0.0.0/0`). Vercel doesn't have a fixed IP address.
   - **Connect → Drivers** and copy the connection string. It looks like `mongodb+srv://user:password@cluster0.xxxx.mongodb.net/`. Put your real password in it (if it has symbols such as `@` or `#`, URL-encode them).
2. Push this folder to its own GitHub repo.
3. In Vercel: **Add New → Project**, import the repo. **Framework Preset: Other.** No build settings.
4. Under **Environment Variables** add:
   - `MONGODB_URI`: the connection string from step 1 (required)
   - `ADMIN_PASSWORD`: your admin password (required; the admin stays locked without it)
   - `PORTFOLIO_URL`: optional, your public site's address (for example `https://hazel.vercel.app`) so the dashboard can link to it
   - `SESSION_SECRET`: optional, any long random string
   - `MONGODB_DB`: optional database name (default `hazel`)
5. Deploy.

Then set up **hazel-portfolio** with the **same** `MONGODB_URI` (see its README). Open your admin URL, sign in, and add your work.

Keep the admin address to yourself. It isn't linked from the public site, search engines are told not to index it, and it's locked behind your password. You can put it on its own domain such as `admin.yourname.com` under **Settings → Domains**.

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

Open http://localhost:3001. Without `ADMIN_PASSWORD` the password is `changeme`. Without `MONGODB_URI` it saves to a `hazel-data` folder next to the two projects (or the folder in `HAZEL_DATA`), so you can try everything without a database. Set `MONGODB_URI` to use your real database locally too. Run the portfolio (port 3000) at the same time to see your changes.

## Good to know

- **Images are stored in MongoDB** along with your content, and are served by the portfolio at `/uploads/…`. Each is saved at up to 2400px wide as WebP (plus a smaller thumbnail), so the 512 MB free tier holds a lot of work.
- Vercel limits each request to 4.5 MB, so images upload one at a time and photos over about 3.5 MB are resized in your browser first.
- Rich text keeps only bold, italic, links, lists and paragraphs. Pasted text is pasted as plain text. Anything else is stripped for safety, on the server as well.
- Links you enter must be a page on your site (`/about`), a section (`/#services`), or start with `https://`, `mailto:` or `tel:`.
- Draft projects are hidden from the site, but their text lives in the same database, so don't put anything confidential in a draft.
- The three sample projects are placeholders. Delete them once you've added your own.
- The logo and favicon are files in `public/assets` (not editable from the admin). The hero and About photos come from the admin.
- Starting from an earlier version that used Vercel Blob? That data isn't moved automatically. Re-add your projects in the admin.

## Files

| Path | What it is |
|---|---|
| `public/` | The admin dashboard (`index.html`, styles, `js/admin.js`, `js/site-editor.js`) |
| `app.js` | Login, upload and project/site API |
| `lib/site.js` | The site content model, defaults and text cleaning (same file as in the portfolio) |
| `lib/clean-site.js` | Checks everything the editor sends before saving |
| `lib/storage.js` | Saves to MongoDB (or the local `hazel-data` folder) |
| `api/index.js`, `vercel.json` | Vercel setup |
| `server.js` | Local server for `npm start` |
