// READ-ONLY storage for the public site.
//   local        : reads JSON files that the admin app saved in the shared hazel-data folder
//   blob         : reads from the Vercel Blob store connected to this project
//   unconfigured : on Vercel with no Blob store connected yet (the site shows the sample projects)
const fs = require('fs');
const path = require('path');

// Local development: both apps share one folder, by default a "hazel-data" folder sitting next to them.
const DATA_ROOT = process.env.HAZEL_DATA ? path.resolve(process.env.HAZEL_DATA) : path.join(__dirname, '..', '..', 'hazel-data');
const DATA_DIR = path.join(DATA_ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_ROOT, 'uploads');

const mode = process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID ? 'blob' : process.env.VERCEL ? 'unconfigured' : 'local';

let blob = null;
const vb = () => (blob ||= require('@vercel/blob'));

async function readJSON(name) {
  if (mode === 'local') {
    try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name + '.json'), 'utf8')); } catch { return null; }
  }
  if (mode === 'blob') {
    try {
      const res = await vb().get(`data/${name}.json`, { access: 'public', useCache: false });
      if (!res || res.statusCode !== 200) return null;
      return JSON.parse(await new Response(res.stream).text());
    } catch (e) { console.error('storage read failed:', e.message); return null; }
  }
  return null;
}

module.exports = { mode, UPLOAD_DIR, readJSON };
