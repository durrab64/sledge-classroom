// Regression guards for the PWA release.
//
// These tests inspect the same configuration the Vite build consumes and the
// real icon files on disk. They do not need a browser or a running server.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pwaManifest, pwaOptions } from '../../pwa.config';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const modernRoot = path.resolve(testDir, '../..');
const repoRoot = path.resolve(modernRoot, '..');
const publicDir = path.join(modernRoot, 'public');

interface PngSize {
  width: number;
  height: number;
}

function readPngSize(filePath: string): PngSize {
  const buffer = readFileSync(filePath);
  const signature = buffer.subarray(0, 8).toString('hex');
  expect(signature).toBe('89504e470d0a1a0a');
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

function assertIcon(
  src: string,
  expectedSize: PngSize,
): void {
  const filePath = path.join(publicDir, src.replace(/^\//, ''));
  expect(existsSync(filePath)).toBe(true);
  expect(readPngSize(filePath)).toEqual(expectedSize);
}

describe('PWA manifest', () => {
  it('uses the existing Sledge identity and production scope', () => {
    expect(pwaManifest.name).toBe('Sledge Classroom');
    expect(pwaManifest.short_name).toBe('Sledge');
    expect(pwaManifest.description).toContain('NUML BSCS');
    expect(pwaManifest.id).toBe('/');
    expect(pwaManifest.start_url).toBe('/');
    expect(pwaManifest.scope).toBe('/');
    expect(pwaManifest.display).toBe('standalone');
    expect(pwaManifest.orientation).toBeUndefined();
    expect(pwaManifest.lang).toBe('en');
    expect(pwaManifest.dir).toBe('ltr');
  });

  it('uses the existing app theme colors', () => {
    expect(pwaManifest.theme_color).toBe('#6366f1');
    expect(pwaManifest.background_color).toBe('#ffffff');
  });

  it('declares real 192px and 512px any/maskable icons', () => {
    const icons = pwaManifest.icons ?? [];
    expect(icons).toHaveLength(4);

    for (const icon of icons) {
      expect(icon.type).toBe('image/png');
      const [width, height] = (icon.sizes ?? '').split('x').map(Number);
      expect(width).toBeGreaterThan(0);
      expect(height).toBe(width);
      assertIcon(icon.src, { width, height });
    }

    expect(icons.map((icon) => icon.purpose)).toEqual(
      expect.arrayContaining(['any', 'maskable']),
    );
    expect(icons.some((icon) => icon.sizes === '192x192')).toBe(true);
    expect(icons.some((icon) => icon.sizes === '512x512')).toBe(true);
  });

  it('has distinct any-purpose and maskable artwork, not renamed copies', () => {
    const any192 = readFileSync(path.join(publicDir, 'pwa-192x192.png'));
    const maskable192 = readFileSync(
      path.join(publicDir, 'pwa-maskable-192x192.png'),
    );
    expect(any192.equals(maskable192)).toBe(false);
  });

  it('has a 180px Apple touch icon and 16/32px browser icons', () => {
    assertIcon('/apple-touch-icon.png', { width: 180, height: 180 });
    assertIcon('/favicon-16x16.png', { width: 16, height: 16 });
    assertIcon('/favicon-32x32.png', { width: 32, height: 32 });
  });
});

describe('PWA service-worker policy', () => {
  const workbox = pwaOptions.workbox!;

  it('precaches the app shell and build assets but not large companions', () => {
    expect(workbox.globPatterns).toEqual(
      expect.arrayContaining(['**/*.{js,css,html,ico,png,svg,woff2}']),
    );
    expect(workbox.globIgnores).toEqual(
      expect.arrayContaining([
        '**/ichigo.gif',
        '**/miku.gif',
        '**/orihime.gif',
        '**/orihime.webp',
      ]),
    );
  });

  it('keeps a waiting worker from taking over an active session', () => {
    expect(pwaOptions.registerType).toBe('prompt');
    expect(pwaOptions.injectRegister).toBe(false);
    expect(workbox.skipWaiting).toBe(false);
    expect(workbox.clientsClaim).toBe(false);
    expect(workbox.cleanupOutdatedCaches).toBe(true);
  });

  it('limits the navigation fallback and excludes protected paths', () => {
    expect(workbox.navigateFallback).toBe('index.html');
    const denylist = (workbox.navigateFallbackDenylist ?? []).filter(
      (pattern): pattern is RegExp => pattern instanceof RegExp,
    );
    for (const pathName of ['/admin', '/admin/', '/login', '/login/']) {
      expect(denylist.some((pattern) => pattern.test(pathName))).toBe(true);
    }
    expect(denylist.some((pattern) => pattern.test('/'))).toBe(false);
    expect(denylist.some((pattern) => pattern.test('/courses'))).toBe(false);
  });

  it('explicitly sends Firebase Auth and data traffic to the network only', () => {
    const runtimeCaching = workbox.runtimeCaching ?? [];
    const networkOnlyPatterns = runtimeCaching
      .filter((rule) => rule.handler === 'NetworkOnly')
      .map((rule) => rule.urlPattern)
      .filter((pattern): pattern is RegExp => pattern instanceof RegExp);

    const sensitiveUrls = [
      'https://identitytoolkit.googleapis.com/v1/accounts:lookup',
      'https://securetoken.googleapis.com/v1/token',
      'https://firestore.googleapis.com/v1/projects/demo/databases/(default)/documents',
      'https://sledge-classroom-default-rtdb.firebaseio.com/now-playing.json',
      'https://sledge-classroom-default-rtdb.firebasedatabase.app/now-playing.json',
      'https://firebasestorage.googleapis.com/v0/b/demo/o/private.pdf',
      'https://sledge-classroom.firebaseapp.com/__/auth/iframe',
    ];

    for (const url of sensitiveUrls) {
      expect(networkOnlyPatterns.some((pattern) => pattern.test(url))).toBe(
        true,
      );
    }
  });

  it('never lets a cache rule match Firebase Auth or data traffic', () => {
    const runtimeCaching = workbox.runtimeCaching ?? [];
    const cacheRules = runtimeCaching.filter(
      (rule) => rule.handler !== 'NetworkOnly',
    );
    const sensitiveUrls = [
      'https://identitytoolkit.googleapis.com/v1/accounts:lookup',
      'https://securetoken.googleapis.com/v1/token',
      'https://firestore.googleapis.com/v1/projects/demo/databases/(default)/documents',
      'https://sledge-classroom-default-rtdb.firebaseio.com/now-playing.json',
      'https://sledge-classroom-default-rtdb.firebasedatabase.app/now-playing.json',
      'https://firebasestorage.googleapis.com/v0/b/demo/o/private.pdf',
      'https://sledge-classroom.firebaseapp.com/__/auth/iframe',
    ];

    for (const url of sensitiveUrls) {
      for (const rule of cacheRules) {
        if (rule.urlPattern instanceof RegExp) {
          expect(rule.urlPattern.test(url)).toBe(false);
        }
      }
    }
  });

  it('bounds every runtime cache with an expiration policy', () => {
    const runtimeCaching = workbox.runtimeCaching ?? [];
    const cacheRules = runtimeCaching.filter(
      (rule) => rule.handler !== 'NetworkOnly',
    );

    expect(cacheRules.length).toBeGreaterThan(0);
    for (const rule of cacheRules) {
      expect(rule.options?.expiration?.maxEntries).toBeGreaterThan(0);
      expect(rule.options?.expiration?.maxAgeSeconds).toBeGreaterThan(0);
    }
  });

  it('does not enable the service worker in development', () => {
    expect(pwaOptions.devOptions?.enabled).toBe(false);
  });
});

describe('PWA document metadata', () => {
  const html = readFileSync(path.join(modernRoot, 'index.html'), 'utf8');

  it('links the real browser and Apple touch icons', () => {
    expect(html).toContain('href="/favicon-32x32.png"');
    expect(html).toContain('href="/favicon-16x16.png"');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('href="/apple-touch-icon.png"');
    expect(html).not.toContain('sizes="497x509"');
  });

  it('keeps the existing theme color and declares app titles', () => {
    expect(html).toContain('name="theme-color" content="#6366f1"');
    expect(html).toContain('name="application-name" content="Sledge Classroom"');
    expect(html).toContain('name="apple-mobile-web-app-title" content="Sledge"');
  });
});

describe('modern Hosting PWA headers', () => {
  const config = JSON.parse(
    readFileSync(path.join(repoRoot, 'firebase.modern.json'), 'utf8'),
  ) as {
    hosting: {
      headers: Array<{
        source: string;
        headers: Array<{ key: string; value: string }>;
      }>;
    };
  };

  function headersFor(source: string): Map<string, string> {
    const rule = config.hosting.headers.find(
      (candidate) => candidate.source === source,
    );
    expect(rule).toBeDefined();
    return new Map(rule?.headers.map((header) => [header.key, header.value]));
  }

  it('revalidates the service worker on every deployment', () => {
    expect(headersFor('/sw.js').get('Cache-Control')).toBe('no-cache');
  });

  it('revalidates the manifest and serves the correct media type', () => {
    const headers = headersFor('/manifest.webmanifest');
    expect(headers.get('Cache-Control')).toBe('no-cache');
    expect(headers.get('Content-Type')).toBe('application/manifest+json');
  });
});
