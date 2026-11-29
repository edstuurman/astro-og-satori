import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  OG_THEMES,
  resolveOgTheme,
  buildOgCardVdom,
  computeOgCacheKey,
  createOgGenerator,
  createPolaroidThumbnail,
  loadInterFonts,
} from '../src/index.js';
import astroOgSatori, { astroOgSatori as namedAstroOgSatori } from '../src/astro.js';

function makeTempDir(prefix = 'astro-og-satori-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createMockRenderers({ pngPayload = 'PNG_MOCK_BYTES', sharpImpl = null } = {}) {
  let satoriCalls = 0;
  let resvgCalls = 0;

  const satori = async (vdom, opts) => {
    satoriCalls += 1;
    assert.equal(opts.width, 1200);
    assert.equal(opts.height, 630);
    assert.ok(Array.isArray(opts.fonts) && opts.fonts.length > 0);
    return `<svg width="${opts.width}" height="${opts.height}"><title>${vdom.type}</title></svg>`;
  };

  class Resvg {
    constructor(svg) {
      resvgCalls += 1;
      this.svg = svg;
    }
    render() {
      return {
        asPng: () => Buffer.from(pngPayload),
      };
    }
  }

  return {
    renderers: {
      satori,
      Resvg,
      ...(sharpImpl ? { sharp: sharpImpl } : {}),
    },
    getCounts: () => ({ satoriCalls, resvgCalls }),
  };
}

function createMockSharp() {
  const calls = [];
  const sharpFn = (input) => {
    const chain = {
      metadata: async () => ({ width: 800, height: 600 }),
      resize: () => chain,
      composite: () => chain,
      rotate: () => chain,
      ensureAlpha: () => chain,
      extractChannel: () => chain,
      blur: () => chain,
      png: () => chain,
      jpeg: (opts) => {
        calls.push({ op: 'jpeg', opts, input: Buffer.isBuffer(input) ? input.toString() : null });
        return {
          toBuffer: async () => Buffer.from(`JPEG_MOCK:${opts?.quality ?? 82}`),
        };
      },
      webp: (opts) => {
        calls.push({ op: 'webp', opts, input: Buffer.isBuffer(input) ? input.toString() : null });
        return {
          toBuffer: async () => Buffer.from(`WEBP_MOCK:${opts?.quality ?? 82}`),
        };
      },
      toBuffer: async () => Buffer.from('SHARP_PNG_MOCK'),
    };
    return chain;
  };
  return { sharpFn, calls };
}

const dummyFonts = [{ name: 'Inter', data: Buffer.from('mock-font-data'), weight: 400, style: 'normal' }];

test('OG_THEMES and resolveOgTheme handle built-in, inferred, and custom themes', () => {
  assert.deepEqual(Object.keys(OG_THEMES), [
    'amber',
    'indigo',
    'emerald',
    'cyan',
    'fuchsia',
    'blue',
    'violet',
  ]);

  assert.equal(resolveOgTheme('cyan'), 'cyan');
  assert.equal(resolveOgTheme(undefined, 'Photograph #12'), 'fuchsia');
  assert.equal(resolveOgTheme(undefined, 'Engineering Article'), 'cyan');
  assert.equal(resolveOgTheme(undefined, 'Living Snapshot'), 'emerald');
  assert.equal(resolveOgTheme(undefined, 'Profile & Background'), 'indigo');
  assert.equal(resolveOgTheme(undefined, 'Direct Connect'), 'blue');
  assert.equal(resolveOgTheme(undefined, 'Topic Archive'), 'violet');
  assert.equal(resolveOgTheme(undefined, 'Changelog'), 'amber');
  assert.equal(resolveOgTheme(undefined, 'Custom Unknown'), 'amber');

  const customThemes = {
    crimson: { ...OG_THEMES.amber, primary: '#dc2626' },
  };
  assert.equal(resolveOgTheme('crimson', 'Article', 'Title', customThemes), 'crimson');
});

test('buildOgCardVdom builds generic 1200x630 VDOM with configurable brand and polaroid layout', () => {
  const defaultVdom = buildOgCardVdom({
    title: 'Hello World',
    description: 'Generic test card',
    pubDate: '2026-10-27T00:00:00Z',
    readingTime: '4 min read',
    tags: ['Astro', 'Satori', 'ExtraTag'],
  });

  const serializedDefault = JSON.stringify(defaultVdom);
  assert.equal(defaultVdom.props.style.width, '1200px');
  assert.equal(defaultVdom.props.style.height, '630px');
  assert.match(serializedDefault, /My Site/);
  assert.match(serializedDefault, /example\.com/);
  assert.match(serializedDefault, /Read Article/);
  assert.match(serializedDefault, /Oct 27, 2026/);
  assert.match(serializedDefault, /#Astro/);
  assert.match(serializedDefault, /#Satori/);
  assert.doesNotMatch(serializedDefault, /#ExtraTag/);
  assert.doesNotMatch(serializedDefault, /stuurman\.com/i);

  const brandedVdom = buildOgCardVdom(
    {
      title: 'Mountain Dawn',
      badge: 'Photograph #1',
      theme: 'fuchsia',
    },
    {
      brand: {
        name: 'Acme Studio',
        domain: 'acme.dev',
        tagline: 'Kyoto, Japan',
        ctaText: 'Open',
      },
    },
    {
      base64: 'data:image/png;base64,AAAA',
      width: 380,
      height: 360,
    }
  );

  const serializedBranded = JSON.stringify(brandedVdom);
  assert.match(serializedBranded, /Acme Studio/);
  assert.match(serializedBranded, /acme\.dev/);
  assert.match(serializedBranded, /Kyoto, Japan/);
  assert.match(serializedBranded, /View Photo/);
  assert.match(serializedBranded, /data:image\/png;base64,AAAA/);
});

test('computeOgCacheKey is deterministic and sensitive to relevant changes', () => {
  const baseProps = {
    title: 'Deterministic Cache Key',
    badge: 'Engineering Article',
    pubDate: '2026-11-01',
    tags: ['Astro', 'Cache'],
  };

  const k1 = computeOgCacheKey(baseProps, { brand: { name: 'Site A', domain: 'a.dev' } });
  const k2 = computeOgCacheKey(baseProps, { brand: { name: 'Site A', domain: 'a.dev' } });
  const k3 = computeOgCacheKey({ ...baseProps, title: 'Modified Title' }, { brand: { name: 'Site A', domain: 'a.dev' } });
  const k4 = computeOgCacheKey(baseProps, { brand: { name: 'Site B', domain: 'a.dev' } });
  const k5 = computeOgCacheKey(baseProps, { brand: { name: 'Site A', domain: 'a.dev' }, format: 'webp' });

  assert.match(k1, /^[0-9a-f]{64}$/);
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
  assert.notEqual(k1, k4);
  assert.notEqual(k1, k5);
});

test('createOgGenerator falls back cleanly to PNG without sharp and enforces atomic disk cache hit/miss', async () => {
  const tmpDir = makeTempDir();
  try {
    const cacheDir = path.join(tmpDir, 'og-cache');
    const { renderers, getCounts } = createMockRenderers({ pngPayload: 'RAW_PNG_CARD' });

    const generator = createOgGenerator({
      cacheDir,
      fonts: dummyFonts,
      renderers,
    });

    const props = {
      title: 'Zero Dependency Test',
      description: 'Testing atomic cache write and PNG fallback',
    };

    const first = await generator.generateWithMeta(props);
    assert.equal(first.format, 'png');
    assert.equal(first.ext, 'png');
    assert.equal(first.mimeType, 'image/png');
    assert.equal(first.cached, false);
    assert.equal(first.buffer.toString(), 'RAW_PNG_CARD');
    assert.deepEqual(getCounts(), { satoriCalls: 1, resvgCalls: 1 });

    const cacheFiles = fs.readdirSync(cacheDir);
    assert.deepEqual(cacheFiles, [`${first.cacheKey}.png`]);

    const second = await generator.generateWithMeta(props);
    assert.equal(second.cached, true);
    assert.equal(second.buffer.toString(), 'RAW_PNG_CARD');
    assert.deepEqual(getCounts(), { satoriCalls: 1, resvgCalls: 1 });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('createOgGenerator encodes JPEG by default and WebP when mock sharp is injected', async () => {
  const tmpDir = makeTempDir();
  try {
    const { sharpFn, calls } = createMockSharp();
    const { renderers } = createMockRenderers({ pngPayload: 'PNG_IN', sharpImpl: sharpFn });

    const jpegGen = createOgGenerator({
      cacheDir: path.join(tmpDir, 'jpeg-cache'),
      fonts: dummyFonts,
      renderers,
    });
    const jpegRes = await jpegGen.generateWithMeta({ title: 'JPEG Card' });
    assert.equal(jpegRes.format, 'jpeg');
    assert.equal(jpegRes.ext, 'jpg');
    assert.equal(jpegRes.mimeType, 'image/jpeg');
    assert.equal(jpegRes.buffer.toString(), 'JPEG_MOCK:82');
    assert.equal(calls[0].op, 'jpeg');

    const webpGen = createOgGenerator({
      cacheDir: path.join(tmpDir, 'webp-cache'),
      format: 'webp',
      quality: 75,
      fonts: dummyFonts,
      renderers,
    });
    const webpRes = await webpGen.generateWithMeta({ title: 'WebP Card' });
    assert.equal(webpRes.format, 'webp');
    assert.equal(webpRes.ext, 'webp');
    assert.equal(webpRes.mimeType, 'image/webp');
    assert.equal(webpRes.buffer.toString(), 'WEBP_MOCK:75');
    assert.equal(calls[1].op, 'webp');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('createOgGenerator throws a clear error when satori is missing and no mock is supplied', async () => {
  const tmpDir = makeTempDir();
  try {
    const generator = createOgGenerator({
      cache: false,
      cacheDir: tmpDir,
      fonts: dummyFonts,
    });

    await assert.rejects(
      () => generator.generate({ title: 'Missing Satori' }),
      /Missing peer dependency 'satori'/
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('loadInterFonts supports custom file paths and throws clearly when @fontsource/inter is missing', () => {
  const tmpDir = makeTempDir();
  try {
    const regularPath = path.join(tmpDir, 'inter-400.woff');
    fs.writeFileSync(regularPath, Buffer.from('woff-400'));

    const loaded = loadInterFonts({ regular: regularPath });
    assert.equal(loaded.length, 3);
    assert.equal(loaded[0].weight, 400);
    assert.equal(loaded[0].data.toString(), 'woff-400');

    assert.throws(() => loadInterFonts(), /Could not locate @fontsource\/inter/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('createPolaroidThumbnail returns null cleanly when sharp or image is missing, and renders with mock sharp', async () => {
  const tmpDir = makeTempDir();
  try {
    assert.equal(await createPolaroidThumbnail(path.join(tmpDir, 'missing.jpg')), null);

    const imgPath = path.join(tmpDir, 'sample.jpg');
    fs.writeFileSync(imgPath, Buffer.from('fake-jpeg'));

    // Without sharp installed, returns null cleanly
    assert.equal(await createPolaroidThumbnail(imgPath, { cache: false }), null);

    // With mock sharp injected, returns base64 Polaroid object and caches per Map
    const { sharpFn } = createMockSharp();
    const cache = new Map();
    const polaroid = await createPolaroidThumbnail(imgPath, { sharp: sharpFn, cache });
    assert.ok(polaroid);
    assert.match(polaroid.base64, /^data:image\/png;base64,/);
    assert.equal(polaroid.width, 860);
    assert.equal(polaroid.height, 660);
    assert.equal(cache.size, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('astroOgSatori integration pre-generates static OG cards into dist/<outputDir> and handles no-op mode', async () => {
  assert.equal(astroOgSatori, namedAstroOgSatori);

  const tmpDir = makeTempDir();
  try {
    const distDir = path.join(tmpDir, 'dist');
    const cacheDir = path.join(tmpDir, 'cache');
    fs.mkdirSync(distDir, { recursive: true });

    const logs = [];
    const logger = { info: (msg) => logs.push(msg) };

    // 1. Clean no-op when pages is omitted
    const noopIntegration = astroOgSatori();
    assert.equal(noopIntegration.name, 'astro-og-satori');
    await noopIntegration.hooks['astro:config:setup']({ logger });
    await noopIntegration.hooks['astro:build:done']({ dir: pathToFileURL(distDir), logger });
    assert.equal(fs.readdirSync(distDir).length, 0);

    // 2. Pre-generation with async pages callback and mock sharp -> .jpg output
    const { sharpFn } = createMockSharp();
    const { renderers } = createMockRenderers({ pngPayload: 'PNG_OUT', sharpImpl: sharpFn });

    const integration = astroOgSatori({
      outputDir: 'social',
      cacheDir,
      fonts: dummyFonts,
      renderers,
      brand: { name: 'Docs', domain: 'docs.example.com' },
      pages: async () => [
        { slug: 'home', title: 'Home Page', theme: 'amber' },
        { slug: 'blog/hello-world', props: { title: 'Hello World', badge: 'Engineering Article' } },
      ],
    });

    await integration.hooks['astro:config:setup']({ logger });
    await integration.hooks['astro:build:done']({ dir: pathToFileURL(distDir), logger });

    const homeCard = path.join(distDir, 'social', 'home.jpg');
    const postCard = path.join(distDir, 'social', 'blog', 'hello-world.jpg');
    assert.equal(fs.existsSync(homeCard), true);
    assert.equal(fs.existsSync(postCard), true);
    assert.equal(fs.readFileSync(homeCard, 'utf8'), 'JPEG_MOCK:82');
    assert.ok(logs.some((line) => line.includes('Generated 2 Open Graph image(s) in social/')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
