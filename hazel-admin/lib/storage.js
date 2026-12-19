// Storage adapter.
//   local        : JSON files in ./data and images in ./uploads (for running on your computer)
//   blob         : Vercel Blob, one PUBLIC store (when a store is connected: BLOB_STORE_ID on Vercel, or BLOB_READ_WRITE_TOKEN)
//   unconfigured : running on Vercel without a Blob store connected (read-only, shows a clear error on save)
const fs = require('fs');
const path = require('path');

// Local development: both apps share one folder, by default a "hazel-data" folder sitting next to them.
const DATA_ROOT = process.env.HAZEL_DATA ? path.resolve(process.env.HAZEL_DATA) : path.join(__dirname, '..', '..', 'hazel-data');
const DATA_DIR = path.join(DATA_ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_ROOT, 'uploads');

const mode = process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID ? 'blob' : process.env.VERCEL ? 'unconfigured' : 'local';

let blob = null;
const vb = () => (blob ||= require('@vercel/blob'));

const NOT_CONFIGURED =
  'Storage is not set up yet. In Vercel, open your project → Storage → create a Blob store (set access to Public), connect it to this project, then redeploy.';

const BLOB_HOST = /^https:\/\/[a-z0-9-]+\.(public|private)\.blob\.vercel-storage\.com\//i;

if (mode === 'local') {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// ---------- JSON documents ----------
async function readJSON(name) {
  if (mode === 'local') {
    try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name + '.json'), 'utf8')); } catch { return null; }
  }
  if (mode === 'blob') {
    const res = await vb().get(`data/${name}.json`, { access: 'public', useCache: false });
    if (!res || res.statusCode !== 200) return null;
    return JSON.parse(await new Response(res.stream).text());
  }
  return null;
}

async function writeJSON(name, data) {
  const body = JSON.stringify(data, null, 2);
  if (mode === 'local') {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const file = path.join(DATA_DIR, name + '.json');
    fs.writeFileSync(file + '.tmp', body);
    fs.renameSync(file + '.tmp', file);
    return;
  }
  if (mode === 'blob') {
    await vb().put(`data/${name}.json`, body, {
      access: 'public', contentType: 'application/json', allowOverwrite: true, addRandomSuffix: false
    });
    return;
  }
  throw new Error(NOT_CONFIGURED);
}

// ---------- image files ----------
async function saveFile(buffer, filename, contentType) {
  if (mode === 'local') {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
    return `/uploads/${filename}`;
  }
  if (mode === 'blob') {
    const r = await vb().put(`uploads/${filename}`, buffer, { access: 'public', contentType, addRandomSuffix: false, allowOverwrite: false });
    return r.url;
  }
  throw new Error(NOT_CONFIGURED);
}

// URLs this app created (never touches the bundled /samples files or anything external)
const isOwnedUrl = (u) => typeof u === 'string' && (u.startsWith('/uploads/') || BLOB_HOST.test(u));
// URLs allowed to be stored on a project (owned files + the bundled sample art)
const isAllowedUrl = (u) => isOwnedUrl(u) || (typeof u === 'string' && /^\/samples\/[\w.-]+$/.test(u));

async function deleteFiles(urls) {
  const owned = [...new Set(urls.filter(isOwnedUrl))];
  if (!owned.length) return;
  if (mode === 'local') {
    for (const u of owned) {
      if (!u.startsWith('/uploads/')) continue;
      const f = path.join(UPLOAD_DIR, path.basename(u));
      fs.unlink(f, () => {});
    }
  } else if (mode === 'blob') {
    const blobUrls = owned.filter((u) => BLOB_HOST.test(u));
    if (blobUrls.length) await vb().del(blobUrls).catch((e) => console.error('blob delete failed', e.message));
  }
}

module.exports = { mode, UPLOAD_DIR, readJSON, writeJSON, saveFile, deleteFiles, isOwnedUrl, isAllowedUrl, NOT_CONFIGURED };
