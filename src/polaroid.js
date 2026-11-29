import fs from 'node:fs';
import path from 'node:path';

const defaultPolaroidCache = new Map();

/**
 * Dynamically load `sharp` if installed. Returns `null` when unavailable.
 *
 * @param {Function} [injectedSharp]
 * @returns {Promise<Function | null>}
 */
async function resolveSharp(injectedSharp) {
  if (typeof injectedSharp === 'function') return injectedSharp;
  try {
    const mod = await import('sharp');
    return mod.default || mod;
  } catch {
    return null;
  }
}

/**
 * Generate a high-resolution Dutch-angle (-3.5°) Polaroid frame with a soft
 * drop shadow for photography Open Graph social cards.
 *
 * Gracefully returns `null` when `imagePath` does not exist or `sharp` is not installed.
 *
 * @param {string} imagePath
 * @param {object} [options]
 * @param {Function} [options.sharp] - Optional injected `sharp` instance for testing or bundling.
 * @param {Map<string, object> | boolean} [options.cache] - Per-config cache Map, `false` to disable, or `true` (default) for shared cache.
 * @param {string} [options.baseDir] - Base directory for relative `imagePath` values.
 * @param {number} [options.angle] - Rotation angle in degrees (default `-3.5`).
 * @returns {Promise<{ base64: string; width: number; height: number } | null>}
 */
export async function createPolaroidThumbnail(imagePath, options = {}) {
  if (!imagePath || typeof imagePath !== 'string') return null;

  const baseDir = options.baseDir || process.cwd();
  const resolvedPath = path.isAbsolute(imagePath)
    ? imagePath
    : path.resolve(baseDir, imagePath);
  const angle = typeof options.angle === 'number' ? options.angle : -3.5;

  const cacheStore =
    options.cache === false
      ? null
      : options.cache instanceof Map
        ? options.cache
        : defaultPolaroidCache;
  const cacheKey = `${resolvedPath}:${angle}`;

  if (cacheStore?.has(cacheKey)) {
    return cacheStore.get(cacheKey);
  }

  if (!fs.existsSync(resolvedPath)) {
    return null;
  }

  const sharpFn = await resolveSharp(options.sharp);
  if (!sharpFn) {
    return null;
  }

  try {
    const photoBuf = fs.readFileSync(resolvedPath);
    const meta = await sharpFn(photoBuf).metadata();
    const isPortrait = (meta?.width || 0) < (meta?.height || 0);

    const photoW = isPortrait ? 230 : 320;
    const photoH = isPortrait ? 290 : 240;

    const resizedPhoto = await sharpFn(photoBuf)
      .resize(photoW, photoH, { fit: 'cover' })
      .toBuffer();

    const padH = 14;
    const padTop = 14;
    const padBottom = 48;
    const frameW = photoW + padH * 2;
    const frameH = photoH + padTop + padBottom;

    const frameSvg = Buffer.from(`
      <svg width="${frameW}" height="${frameH}">
        <defs>
          <linearGradient id="cardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="100%" stop-color="#f3f1ec"/>
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="${frameW}" height="${frameH}" rx="4" fill="url(#cardGrad)"/>
        <rect x="${padH - 0.5}" y="${padTop - 0.5}" width="${photoW + 1}" height="${photoH + 1}" fill="none" stroke="#e2e8f0" stroke-width="1"/>
      </svg>
    `);

    const polaroidBase = await sharpFn(frameSvg)
      .composite([{ input: resizedPhoto, left: padH, top: padTop }])
      .png()
      .toBuffer();

    const rotated = await sharpFn(polaroidBase)
      .rotate(angle, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();

    const rotMeta = await sharpFn(rotated).metadata();
    const rotW = rotMeta?.width || frameW;
    const rotH = rotMeta?.height || frameH;

    const shadowMask = await sharpFn(rotated)
      .ensureAlpha()
      .extractChannel(3)
      .blur(16)
      .toBuffer();

    const shadowLayer = await sharpFn({
      create: {
        width: rotW,
        height: rotH,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0.7 },
      },
    })
      .composite([{ input: shadowMask, blend: 'dest-in' }])
      .png()
      .toBuffer();

    const canvasW = rotW + 60;
    const canvasH = rotH + 60;

    const finalComposite = await sharpFn({
      create: {
        width: canvasW,
        height: canvasH,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([
        { input: shadowLayer, left: 34, top: 48 },
        { input: rotated, left: 30, top: 30 },
      ])
      .png()
      .toBuffer();

    const result = {
      base64: `data:image/png;base64,${Buffer.from(finalComposite).toString('base64')}`,
      width: canvasW,
      height: canvasH,
    };

    cacheStore?.set(cacheKey, result);
    return result;
  } catch {
    return null;
  }
}
