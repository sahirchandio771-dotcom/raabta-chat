import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const distDir = path.join(__dirname, 'dist');

app.disable('x-powered-by');
// index: false so "/" serves the About & Download website instead of the chat app directly
app.use(express.static(distDir, { dotfiles: 'allow', index: false }));

app.get('/.well-known/assetlinks.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.sendFile(path.join(distDir, '.well-known', 'assetlinks.json'));
});

app.get('/download/Raabta.apk', (_req, res) => {
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', 'attachment; filename="Raabta.apk"');
  res.sendFile(path.join(distDir, 'download', 'Raabta.apk'));
});

app.get('/download/Raabta.ipa', (_req, res) => {
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', 'attachment; filename="Raabta.ipa"');
  res.sendFile(path.join(distDir, 'download', 'Raabta.ipa'));
});

app.get('/api/time', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ nowMs: Date.now() });
});

app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Public website: About & Download page only (Android APK + iPhone IPA)
app.get('/', (_req, res) => {
  res.sendFile(path.join(distDir, 'landing.html'));
});

app.get('/install', (_req, res) => {
  res.sendFile(path.join(distDir, 'landing.html'));
});

// Mobile app entry route used by Android APK & iPhone IPA
app.get('/app', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.get('/app/*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

// Any unknown route shows the public About & Download website
app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'landing.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Raabta running at http://localhost:${PORT}`);
});
