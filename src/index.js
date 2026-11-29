import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadInterFonts } from './fonts.js';
import { createPolaroidThumbnail } from './polaroid.js';
import { buildOgCardVdom, formatOgDate } from './template.js';
import { OG_THEMES, getOgThemeColors, resolveOgTheme } from './themes.js';

export {
  OG_THEMES,
  resolveOgTheme,
  buildOgCardVdom,
  loadInterFonts,
  createPolaroidThumbnail,
  formatOgDate,
};

let templateDigestCache = null;
let tmpSequence = 0;

function getTemplateDigest() {
  if (templateDigestCache) return templateDigestCache;
  try {
    const templatePath = fileURLToPath(new URL('./template.js', import.meta.url));
    const content = fs.readFileSync(templatePath);
    templateDigestCache = crypto.createHash('sha256').update(content).digest('hex').slice(0, 16);
  } catch {
    templateDigestCache = '1.0.0';
  }
  return templateDigestCache;
}

/**
 * Compute a deterministic SHA-256 cache key for an Open Graph card.
 *
 * @param {object} props
 * @param {object} [config]
 * @returns {string}
 */
export function computeOgCacheKey(props, config = {}) {
  const resolvedTheme = resolveOgTheme(
    props?.theme,
    props?.badge,
    props?.title,
    config?.themes
  );
  const themeColors = getOgThemeColors(resolvedTheme, config?.themes);

  const brand = {
    name: config?.brand?.name ?? 'My Site',
    domain: config?.brand?.domain ?? 'example.com',
    tagline: config?.brand?.tagline ?? null,
    ctaText: config?.brand?.ctaText ?? 'Read Article',
    showLogo: config?.brand?.showLogo !== false,
  };

  const payload = JSON.stringify({
    v: getTemplateDigest(),
    format: config?.format ?? 'auto',
    quality: config?.quality ?? 82,
    width: config?.width ?? 1200,
    height: config?.height ?? 630,
    brand,
    title: props?.title ?? '',
    theme: resolvedTheme,
    themeColors,
    description: props?.description ?? null,
    badge: props?.badge ?? 'Article',
    pubDate: formatOgDate(props?.pubDate),
    updatedDate: formatOgDate(props?.updatedDate),
    readingTime: props?.readingTime ?? null,
    tags: Array.isArray(props?.tags) ? props.tags.slice(0, 3) : [],
    ctaText: props?.ctaText ?? null,
    location: props?.location ?? null,
    photoPath: props?.photoPath ?? props?.photoFilename ?? null,
  });

  return crypto.createHash('sha256').update(payload).digest('hex');
}

/**
 * Create a reusable Open Graph image generator backed by Satori, Resvg,
 * optional Sharp compression, and an atomic content-addressed disk cache.
 *
 * @param {object} [config]
 * @returns {object}
 */
export function createOgGenerator(config = {}) {
  const width = config.width ?? 1200;
  const height = config.height ?? 630;
  const quality = config.quality ?? 82;
  const cacheEnabled = config.cache !== false;
  const cacheDir = path.resolve(process.cwd(), config.cacheDir ?? '.cache/astro-og-satori');
  const requestedFormat = config.format;
  const polaroidCache = new Map();

  let sharpLoaded = false;
  let sharpImpl = config.renderers?.sharp ?? null;
  let satoriImpl = config.renderers?.satori ?? null;
  let resvgImpl = config.renderers?.Resvg ?? null;
  let cachedFonts = null;
  let cacheDirReady = false;

  async function getSharp() {
    if (sharpImpl) return sharpImpl;
    if (sharpLoaded) return null;
    sharpLoaded = true;
    try {
      const mod = await import('sharp');
      sharpImpl = mod.default || mod;
      return sharpImpl;
    } catch {
      return null;
    }
  }

  async function getSatori() {
    if (satoriImpl) return satoriImpl;
    try {
      const mod = await import('satori');
      satoriImpl = mod.default || mod;
      if (typeof satoriImpl !== 'function') {
        throw new Error('Invalid satori export');
      }
      return satoriImpl;
    } catch (err) {
      throw new Error(
        `[astro-og-satori] Missing peer dependency 'satori'. Install it with: npm install satori (${err instanceof Error ? err.message : String(err)})`
      );
    }
  }

  async function getResvg() {
    if (resvgImpl) return resvgImpl;
    try {
      const mod = await import('@resvg/resvg-js');
      resvgImpl = mod.Resvg || mod.default?.Resvg || mod.default;
      if (typeof resvgImpl !== 'function') {
        throw new Error('Invalid @resvg/resvg-js export');
      }
      return resvgImpl;
    } catch (err) {
      throw new Error(
        `[astro-og-satori] Missing peer dependency '@resvg/resvg-js'. Install it with: npm install @resvg/resvg-js (${err instanceof Error ? err.message : String(err)})`
      );
    }
  }

  async function resolveOutputFormat() {
    if (requestedFormat === 'png') {
      return { format: 'png', ext: 'png', mimeType: 'image/png', sharpFn: null };
    }

    const sharpFn = await getSharp();
    if (sharpFn) {
      const format = requestedFormat === 'webp' ? 'webp' : 'jpeg';
      return {
        format,
        ext: format === 'jpeg' ? 'jpg' : format,
        mimeType: format === 'jpeg' ? 'image/jpeg' : 'image/webp',
        sharpFn,
      };
    }

    // Cleanly fall back to PNG if sharp is unavailable
    return { format: 'png', ext: 'png', mimeType: 'image/png', sharpFn: null };
  }

  function getFonts() {
    if (cachedFonts) return cachedFonts;
    cachedFonts = loadInterFonts(config.fonts);
    return cachedFonts;
  }

  function writeCacheAtomically(cacheFile, buffer) {
    if (!cacheEnabled) return;
    try {
      if (!cacheDirReady) {
        fs.mkdirSync(cacheDir, { recursive: true });
        cacheDirReady = true;
      }
      const tmpFile = `${cacheFile}.${process.pid}.${++tmpSequence}.tmp`;
      fs.writeFileSync(tmpFile, buffer);
      fs.renameSync(tmpFile, cacheFile);
    } catch {
      // Ignore non-fatal disk cache write errors
    }
  }

  /**
   * Generate an Open Graph card image buffer along with resolved format and cache metadata.
   *
   * @param {object} props
   * @returns {Promise<{ buffer: Buffer; format: 'png' | 'jpeg' | 'webp'; ext: 'png' | 'jpg' | 'webp'; mimeType: string; cacheKey: string; cached: boolean }>}
   */
  async function generateWithMeta(props) {
    const { format, ext, mimeType, sharpFn } = await resolveOutputFormat();
    const cacheKey = computeOgCacheKey(props, { ...config, format });
    const cacheFile = path.join(cacheDir, `${cacheKey}.${ext}`);

    if (cacheEnabled) {
      try {
        if (fs.existsSync(cacheFile)) {
          const cachedBuffer = fs.readFileSync(cacheFile);
          return { buffer: cachedBuffer, format, ext, mimeType, cacheKey, cached: true };
        }
      } catch {
        // Fall through to full render on cache read error
      }
    }

    const photoInput = props?.photoPath ?? props?.photoFilename;
    const polaroid = photoInput
      ? await createPolaroidThumbnail(photoInput, {
          sharp: sharpFn,
          cache: polaroidCache,
          baseDir: config.photoDir,
        })
      : null;

    const fonts = getFonts();
    const vdom = buildOgCardVdom(props, config, polaroid);
    const satoriFn = await getSatori();

    const svg = await satoriFn(vdom, {
      width,
      height,
      fonts,
    });

    const ResvgClass = await getResvg();
    const resvg = new ResvgClass(svg, {
      fitTo: {
        mode: 'width',
        value: width,
      },
    });
    const renderedPng = resvg.render().asPng();
    const pngBuffer = Buffer.isBuffer(renderedPng) ? renderedPng : Buffer.from(renderedPng);

    let outBuffer = pngBuffer;
    if (format === 'jpeg' && sharpFn) {
      outBuffer = Buffer.from(
        await sharpFn(pngBuffer).jpeg({ quality, mozjpeg: true }).toBuffer()
      );
    } else if (format === 'webp' && sharpFn) {
      outBuffer = Buffer.from(
        await sharpFn(pngBuffer).webp({ quality }).toBuffer()
      );
    }

    writeCacheAtomically(cacheFile, outBuffer);

    return { buffer: outBuffer, format, ext, mimeType, cacheKey, cached: false };
  }

  /**
   * Generate an Open Graph card image buffer.
   *
   * @param {object} props
   * @returns {Promise<Buffer>}
   */
  async function generate(props) {
    const { buffer } = await generateWithMeta(props);
    return buffer;
  }

  return {
    generate,
    generateWithMeta,
    resolveFormat: resolveOutputFormat,
    computeCacheKey: (props) => computeOgCacheKey(props, config),
  };
}
