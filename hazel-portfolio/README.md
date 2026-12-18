# Hazel: portfolio website

A minimalist portfolio for a visual identity & brand designer, with a built-in admin where you upload your own work.

- Black & white base with six accent colours (ember, azure, lime, violet, rose, sun). Each project picks its accent.
- Light / dark mode toggle (remembers your choice, follows your device by default)
- Fully responsive, with a hamburger menu on phones and tablets
- Admin at `/admin`: create, edit, reorder, publish/unpublish and delete projects; drag-and-drop image upload with automatic resizing and compression; edit your About text, services, email and social links
- Your logo is used in the header, footer, favicon and hero (it follows the theme colour)

## Run it

You need Node.js 18 or newer.

```bash
npm install
ADMIN_PASSWORD="choose-a-strong-password" npm start
```

Windows (PowerShell):

```powershell
npm install
$env:ADMIN_PASSWORD="choose-a-strong-password"; npm start
```

Then open http://localhost:3000 for the site and http://localhost:3000/admin to sign in.

If you don't set `ADMIN_PASSWORD`, the password is `changeme`. Change it before putting the site online.

## Adding your work

1. Go to `/admin` and sign in.
2. **New project**: add a title, client, year, category, description, pick an accent colour, drop in your images.
3. For each image you can add a caption and choose **Full width** or **Half width**. Two half-width images in a row sit side by side. Use ★ to choose the cover, and the arrows to reorder.
4. Toggle **Published** to make it live, or leave it as a draft. **Show on home page** puts it in Selected work on the home page.

The three sample projects (Ember, Northwind, Marlow) are placeholders: delete them in the admin once you've added your own.

## Where things live

| Path | What it is |
|---|---|
| `public/` | The website (HTML, CSS, JS, logo in `public/assets/`) |
| `data/` | Your projects and site text (JSON files). **Back this up.** |
| `uploads/` | Your uploaded images. **Back this up.** |
| `server.js` | The server and admin API |

## Putting it online

This is a small Node app with a persistent `data/` and `uploads/` folder, so it needs a host that keeps files between restarts: a small VPS, Render, Railway or Fly.io with a persistent volume. Static-only hosts (Netlify, GitHub Pages) won't work because the admin needs a server.

When deployed, set `NODE_ENV=production` (marks the login cookie as secure, so serve over HTTPS), `ADMIN_PASSWORD`, and mount a persistent volume for `data/` and `uploads/`. The server listens on `PORT` (default 3000).

## Notes

- Fonts (Bricolage Grotesque and Inter) load from Google Fonts. Without a connection the site falls back to your system font.
- The contact form opens the visitor's email app with a pre-filled message to your email address. Set your address in **Admin > Site content**.
- Supported uploads: JPG, PNG, WebP, GIF, AVIF, TIFF (up to 40 MB each). They're converted to WebP automatically.
