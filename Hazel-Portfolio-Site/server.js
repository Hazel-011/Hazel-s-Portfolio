// Local development server for the public site: `npm start`
const app = require('./app');
const storage = require('./lib/storage');
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n  Hazel portfolio (public site) running at http://localhost:${PORT}   (storage: ${storage.mode})\n`);
});
