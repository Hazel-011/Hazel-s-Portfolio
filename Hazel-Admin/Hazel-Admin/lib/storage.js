// Storage adapter.
//   mongo        : MongoDB (Atlas). Set MONGODB_URI. Content is saved in a "docs" collection and images in a "files" collection.
//   local        : JSON files in a shared folder and images in ./uploads (for running on your computer, no database needed)
//   unconfigured : running on Vercel without MONGODB_URI (read-only, shows a clear error on save)
const fs = require('fs');
const path = require('path');

// Local development: both apps share one folder, by default a "hazel-data" folder sitting next to them.
const DATA_ROOT = process.env.HAZEL_DATA ? path.resolve(process.env.HAZEL_DATA) : path.join(__dirname, '..', '..', 'hazel-data');
const DATA_DIR = path.join(DATA_ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_ROOT, 'uploads');

const MONGODB_URI = process.env.MONGODB_URI || '';
const DB_NAME = process.env.MONGODB_DB || 'hazel';
const mode = MONGODB_URI ? 'mongo' : process.env.VERCEL ? 'unconfigured' : 'local';

const NOT_CONFIGURED =
  'Storage is not set up yet. Add your MongoDB connection string as the MONGODB_URI environment variable in Vercel (Settings → Environment Variables), then redeploy.';

if (mode === 'local') {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// One connection is reused between requests (important on serverless).
async function db() {
  if (!global.__hazelMongo) {
    const { MongoClient } = require('mongodb');
    const client = new MongoClient(MONGODB_URI, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 });
    global.__hazelMongo = client.connect().then((c) => c.db(DB_NAME)).catch((e) => { global.__hazelMongo = null; throw e; });
  }
  return global.__hazelMongo;
}

// ---------- content documents (site, projects) ----------
async function readJSON(name) {
  if (mode === 'local') {
    try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name + '.json'), 'utf8')); } catch { return null; }
  }
  if (mode === 'mongo') {
    const row = await (await db()).collection('docs').findOne({ _id: name });
    return row ? row.data : null;
  }
  return null;
}

async function writeJSON(name, data) {
  if (mode === 'local') {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const file = path.join(DATA_DIR, name + '.json');
    fs.writeFileSync(file + '.tmp', JSON.stringify(data, null, 2));
    fs.renameSync(file + '.tmp', file);
    return;
  }
  if (mode === 'mongo') {
    await (await db()).collection('docs').replaceOne({ _id: name }, { _id: name, data, updatedAt: new Date() }, { upsert: true });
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
  if (mode === 'mongo') {
    const { Binary } = require('mongodb');
    await (await db()).collection('files').replaceOne(
      { _id: filename }, { _id: filename, contentType, data: new Binary(buffer), createdAt: new Date() }, { upsert: true });
    return `/uploads/${filename}`;
  }
  throw new Error(NOT_CONFIGURED);
}

// Used by the /uploads/:name route when images live in MongoDB
async function getFile(name) {
  if (mode !== 'mongo' || !/^[\w.-]+$/.test(name)) return null;
  const row = await (await db()).collection('files').findOne({ _id: name });
  if (!row) return null;
  const bin = row.data;
  return { contentType: row.contentType || 'application/octet-stream', data: Buffer.from(bin.buffer.subarray(0, bin.position ?? bin.buffer.length)) };
}

// URLs this app created (never touches the bundled /samples files or anything external)
const isOwnedUrl = (u) => typeof u === 'string' && /^\/uploads\/[\w.-]+$/.test(u);
// URLs allowed to be stored (owned files + the bundled sample art and portrait)
const isAllowedUrl = (u) => isOwnedUrl(u) || (typeof u === 'string' && /^\/samples\/[\w.-]+$/.test(u));

async function deleteFiles(urls) {
  const names = [...new Set(urls.filter(isOwnedUrl).map((u) => path.basename(u)))];
  if (!names.length) return;
  try {
    if (mode === 'local') names.forEach((n) => fs.unlink(path.join(UPLOAD_DIR, n), () => {}));
    else if (mode === 'mongo') await (await db()).collection('files').deleteMany({ _id: { $in: names } });
  } catch (e) { console.error('file delete failed', e.message); }
}

module.exports = { mode, UPLOAD_DIR, readJSON, writeJSON, saveFile, getFile, deleteFiles, isOwnedUrl, isAllowedUrl, NOT_CONFIGURED };
