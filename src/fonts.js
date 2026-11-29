import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const fontBufferCache = new Map();
let defaultInterFontsCache = null;

/**
 * Read a font input (file path or binary buffer) into a `Buffer` with in-memory caching.
 *
 * @param {string | Buffer | Uint8Array | ArrayBuffer} source
 * @returns {Buffer}
 */
function toFontBuffer(source) {
  if (typeof source === 'string') {
    const resolved = path.resolve(source);
    if (fontBufferCache.has(resolved)) {
      return fontBufferCache.get(resolved);
    }
    const buf = fs.readFileSync(resolved);
    fontBufferCache.set(resolved, buf);
    return buf;
  }
  if (Buffer.isBuffer(source)) return source;
  if (source instanceof Uint8Array) return Buffer.from(source);
  if (source instanceof ArrayBuffer) return Buffer.from(source);
  throw new TypeError('[astro-og-satori] Font data must be a file path string, Buffer, Uint8Array, or ArrayBuffer.');
}

/**
 * Resolve the `@fontsource/inter/files` directory from either the consumer workspace
 * or this package's module resolution graph.
 *
 * @returns {string | null}
 */
function resolveInterFontDir() {
  const candidates = [];

  try {
    const cwdRequire = createRequire(pathToFileURL(path.join(process.cwd(), 'package.json')).href);
    candidates.push(path.dirname(cwdRequire.resolve('@fontsource/inter/package.json')));
  } catch {
    // Ignore resolution miss from cwd
  }

  if (typeof import.meta.resolve === 'function') {
    try {
      const resolvedUrl = import.meta.resolve('@fontsource/inter/package.json');
      candidates.push(path.dirname(fileURLToPath(resolvedUrl)));
    } catch {
      // Ignore resolution miss from import.meta.resolve
    }
  }

  try {
    const localRequire = createRequire(import.meta.url);
    candidates.push(path.dirname(localRequire.resolve('@fontsource/inter/package.json')));
  } catch {
    // Ignore resolution miss from package root
  }

  candidates.push(path.resolve(process.cwd(), 'node_modules/@fontsource/inter'));

  for (const pkgRoot of candidates) {
    const filesDir = path.join(pkgRoot, 'files');
    if (fs.existsSync(path.join(filesDir, 'inter-latin-400-normal.woff'))) {
      return filesDir;
    }
  }

  return null;
}

/**
 * Load Inter font descriptors for Satori.
 *
 * Accepts:
 * - An array of Satori font descriptors (`{ name, data, weight, style }`) where `data` can be a Buffer or file path
 * - An object mapping `{ regular, semiBold, bold }` (or `{ 400, 600, 700 }`) to Buffers or file paths
 * - `undefined` to automatically resolve `@fontsource/inter` WOFF files (cached in memory)
 *
 * @param {Array<object> | object} [fontPaths]
 * @returns {Array<{ name: string; data: Buffer; weight: number; style: string }>}
 */
export function loadInterFonts(fontPaths) {
  if (Array.isArray(fontPaths)) {
    return fontPaths.map((font) => ({
      name: font.name || 'Inter',
      data: toFontBuffer(font.data),
      weight: font.weight ?? 400,
      style: font.style || 'normal',
    }));
  }

  if (fontPaths && typeof fontPaths === 'object') {
    const regularSrc = fontPaths.regular ?? fontPaths[400];
    const semiBoldSrc = fontPaths.semiBold ?? fontPaths[600] ?? regularSrc;
    const boldSrc = fontPaths.bold ?? fontPaths[700] ?? semiBoldSrc ?? regularSrc;

    if (!regularSrc) {
      throw new Error(
        '[astro-og-satori] Custom font map must include at least `regular` (or weight `400`).'
      );
    }

    return [
      { name: 'Inter', data: toFontBuffer(regularSrc), weight: 400, style: 'normal' },
      { name: 'Inter', data: toFontBuffer(semiBoldSrc), weight: 600, style: 'normal' },
      { name: 'Inter', data: toFontBuffer(boldSrc), weight: 700, style: 'normal' },
    ];
  }

  if (defaultInterFontsCache) {
    return defaultInterFontsCache;
  }

  const fontDir = resolveInterFontDir();
  if (!fontDir) {
    throw new Error(
      '[astro-og-satori] Could not locate @fontsource/inter. Install it (`npm install @fontsource/inter`) or pass custom `fonts` to createOgGenerator().'
    );
  }

  const regular = toFontBuffer(path.join(fontDir, 'inter-latin-400-normal.woff'));
  const semiBoldPath = path.join(fontDir, 'inter-latin-600-normal.woff');
  const boldPath = path.join(fontDir, 'inter-latin-700-normal.woff');

  const semiBold = fs.existsSync(semiBoldPath) ? toFontBuffer(semiBoldPath) : regular;
  const bold = fs.existsSync(boldPath) ? toFontBuffer(boldPath) : semiBold;

  defaultInterFontsCache = [
    { name: 'Inter', data: regular, weight: 400, style: 'normal' },
    { name: 'Inter', data: semiBold, weight: 600, style: 'normal' },
    { name: 'Inter', data: bold, weight: 700, style: 'normal' },
  ];

  return defaultInterFontsCache;
}
