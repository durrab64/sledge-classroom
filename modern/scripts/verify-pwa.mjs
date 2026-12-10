// Post-build PWA verification.
//
// Run after `npm run build`:
//   npm run verify:pwa
//
// This script inspects the real production output, not the source config.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const modernRoot = path.resolve(scriptDir, '..');
const distDir = path.join(modernRoot, 'dist');
const publicDir = path.join(modernRoot, 'public');
const repoRoot = path.resolve(modernRoot, '..');

const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    console.log(`PASS  ${name}`);
  } else {
    failures.push(detail ? `${name}: ${detail}` : name);
    console.error(`FAIL  ${name}${detail ? `: ${detail}` : ''}`);
  }
}

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

function readPngSize(filePath) {
  const buffer = readFileSync(filePath);
  if (buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
    throw new Error(`Not a PNG: ${filePath}`);
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

const manifestPath = path.join(distDir, 'manifest.webmanifest');
const indexPath = path.join(distDir, 'index.html');
const swPath = path.join(distDir, 'sw.js');

check('production manifest exists', existsSync(manifestPath));
check('production app shell exists', existsSync(indexPath));
check('production service worker exists', existsSync(swPath));

if (failures.length > 0) {
  process.exit(1);
}

const manifest = readJson(manifestPath);
const html = readFileSync(indexPath, 'utf8');
const sw = readFileSync(swPath, 'utf8');
// Minified regex literals escape dots and slashes; strip those escapes only
// for the human-readable endpoint checks below.
const swSearch = sw.replace(/\\/g, '');

check('manifest name is Sledge Classroom', manifest.name === 'Sledge Classroom');
check('manifest short name is Sledge', manifest.short_name === 'Sledge');
check('manifest description is present', typeof manifest.description === 'string' && manifest.description.length > 20);
check('manifest start_url is /', manifest.start_url === '/');
check('manifest scope is /', manifest.scope === '/');
check('manifest id is /', manifest.id === '/');
check('manifest display is standalone', manifest.display === 'standalone');
check('manifest does not force portrait orientation', manifest.orientation === undefined);
check('manifest theme color matches the app', manifest.theme_color === '#6366f1');
check('manifest background color is white', manifest.background_color === '#ffffff');
check('manifest language is English', manifest.lang === 'en');

check('manifest declares icons', Array.isArray(manifest.icons) && manifest.icons.length >= 4);
for (const icon of manifest.icons ?? []) {
  const relative = icon.src.replace(/^\//, '');
  const distIcon = path.join(distDir, relative);
  const publicIcon = path.join(publicDir, relative);
  const [width, height] = (icon.sizes ?? '').split('x').map(Number);

  check(`icon ${icon.src} exists in dist`, existsSync(distIcon));
  check(`icon ${icon.src} exists in public`, existsSync(publicIcon));
  if (existsSync(distIcon)) {
    const size = readPngSize(distIcon);
    check(
      `icon ${icon.src} is ${width}x${height}`,
      size.width === width && size.height === height,
      `found ${size.width}x${size.height}`,
    );
  }
  check(`icon ${icon.src} has a purpose`, icon.purpose === 'any' || icon.purpose === 'maskable');
}

check('manifest link is injected into the app shell', html.includes('rel="manifest" href="/manifest.webmanifest"'));
check('theme-color is present in the app shell', html.includes('name="theme-color" content="#6366f1"'));
check('Apple touch icon is linked', html.includes('href="/apple-touch-icon.png"'));
check('no automatic registerSW.js script is injected', !html.includes('registerSW.js'));

check('service worker precaches the app shell', sw.includes('precacheAndRoute'));
check('service worker cleans outdated caches', sw.includes('cleanupOutdatedCaches'));
check('service worker has a bounded navigation route', sw.includes('NavigationRoute'));
check('service worker keeps a waiting worker inactive', !sw.includes('self.skipWaiting()') || sw.includes('message'));

for (const host of [
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firestore.googleapis.com',
  'firebaseio.com',
  'firebasedatabase.app',
  'firebasestorage.googleapis.com',
]) {
  check(
    `service worker excludes ${host} from caching`,
    swSearch.includes(host),
  );
}
check(
  'service worker excludes the Firebase Auth iframe',
  swSearch.includes('__/auth'),
);

const precacheStart = sw.indexOf('precacheAndRoute([');
const precacheEnd = sw.indexOf('],{}', precacheStart);
const precacheSection =
  precacheStart >= 0 && precacheEnd > precacheStart
    ? sw.slice(precacheStart, precacheEnd)
    : '';
const precacheUrls = [...precacheSection.matchAll(/url:"([^"]+)"/g)].map(
  (match) => match[1],
);

check('precache list is not empty', precacheUrls.length > 0);
check('precache includes index.html', precacheUrls.includes('index.html'));
check(
  'precache excludes large decorative companions',
  !precacheUrls.some((url) =>
    /(?:ichigo|miku|orihime)\.(?:gif|webp)$/.test(url),
  ),
);
check(
  'precache contains no Firebase endpoints',
  !precacheUrls.some((url) =>
    /identitytoolkit|securetoken|firestore|firebaseio|firebasedatabase|firebasestorage/i.test(
      url,
    ),
  ),
);
const duplicates = precacheUrls.filter(
  (url, index) => precacheUrls.indexOf(url) !== index,
);
check('precache has no duplicate URLs', duplicates.length === 0, duplicates.join(', '));

const workboxFiles = readdirSync(distDir).filter((name) =>
  /^workbox-.*\.js$/.test(name),
);
check('exactly one Workbox runtime is emitted', workboxFiles.length === 1, workboxFiles.join(', '));

const hosting = readJson(path.join(repoRoot, 'firebase.modern.json'));
const hostingHeaders = hosting.hosting.headers ?? [];

function headersFor(source) {
  const rule = hostingHeaders.find((candidate) => candidate.source === source);
  return new Map((rule?.headers ?? []).map((header) => [header.key, header.value]));
}

check(
  'Hosting revalidates /sw.js',
  headersFor('/sw.js').get('Cache-Control') === 'no-cache',
);
check(
  'Hosting revalidates /manifest.webmanifest',
  headersFor('/manifest.webmanifest').get('Cache-Control') === 'no-cache',
);
check(
  'Hosting serves the manifest media type',
  headersFor('/manifest.webmanifest').get('Content-Type') ===
    'application/manifest+json',
);

console.log('');
console.log(
  failures.length === 0
    ? `PWA verification passed (${precacheUrls.length} precached URLs).`
    : `PWA verification failed with ${failures.length} issue(s).`,
);

if (failures.length > 0) {
  process.exit(1);
}
