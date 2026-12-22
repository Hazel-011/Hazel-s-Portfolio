// Local development server for the admin: `npm start`
const app = require('./app');
const storage = require('./lib/storage');
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n  Hazel ADMIN running at http://localhost:${PORT}   (storage: ${storage.mode})`);
  if (!process.env.ADMIN_PASSWORD) console.log('  ⚠  Using the default admin password "changeme". Set ADMIN_PASSWORD before going live.');
  console.log('');
});
