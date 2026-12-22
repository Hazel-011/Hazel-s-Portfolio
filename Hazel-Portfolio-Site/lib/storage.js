// READ-ONLY storage for the public site.
//   mongo        : reads content and images from MongoDB (MONGODB_URI), the same database the admin app saves to
//   local        : reads JSON files that the admin app saved in the shared hazel-data folder
//   unconfigured : on Vercel with no MONGODB_URI yet (the site shows the sample projects)
const fs = require('fs');
const path = require('path');

const DATA_ROOT = process.env.HAZEL_DATA ? path.resolve(process.env.HAZEL_DATA) : path.join(__dirname, '..', '..', 'hazel-data');
const DATA_DIR = path.join(DATA_ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_ROOT, 'uploads');

const MONGODB_URI = process.env.MONGODB_URI || '';
const DB_NAME = process.env.MONGODB_DB || 'hazel';
const mode = MONGODB_URI ? 'mongo' : process.env.VERCEL ? 'unconfigured' : 'local';

async function db() {
  if (!global.__hazelMongo) {
    const { MongoClient } = require('mongodb');
    const client = new MongoClient(MONGODB_URI, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 });
    global.__hazelMongo = client.connect().then((c) => c.db(DB_NAME)).catch((e) => { global.__hazelMongo = null; throw e; });
  }
  return global.__hazelMongo;
}

async function readJSON(name) {
  if (mode === 'local') {
    try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name + '.json'), 'utf8')); } catch { return null; }
  }
  if (mode === 'mongo') {
    try {
      const row = await (await db()).collection('docs').findOne({ _id: name });
      return row ? row.data : null;
    } catch (e) { console.error('storage read failed:', e.message); return null; }
  }
  return null;
}

async function getFile(name) {
  if (mode !== 'mongo' || !/^[\w.-]+$/.test(name)) return null;
  const row = await (await db()).collection('files').findOne({ _id: name });
  if (!row) return null;
  const bin = row.data;
  return { contentType: row.contentType || 'application/octet-stream', data: Buffer.from(bin.buffer.subarray(0, bin.position ?? bin.buffer.length)) };
}

module.exports = { mode, UPLOAD_DIR, readJSON, getFile };
