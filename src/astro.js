import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createOgGenerator } from './index.js';

/**
 * Optional Astro integration for `astro-og-satori`.
 *
 * - When `pages` is supplied (as an array or async function), pre-generates
 *   Open Graph cards into `dist/<outputDir>/<slug>.<ext>` during `astro:build:done`.
 * - When `pages` is omitted, acts as a clean no-op integration so projects can
 *   drive dynamic `src/pages/og/[...slug].ts` endpoints directly with `createOgGenerator`.
 *
 * @param {import('./astro.d.ts').AstroOgSatoriOptions} [options]
 * @returns {import('./astro.d.ts').AstroIntegration}
 */
export function astroOgSatori(options = {}) {
  const outputDir = String(options.outputDir ?? 'og').replace(/^\/+|\/+$/g, '');

  return {
    name: 'astro-og-satori',
    hooks: {
      'astro:config:setup': ({ logger }) => {
        if (options.pages) {
          logger?.info?.(
            `[astro-og-satori] Pre-generation enabled (outputDir: "/${outputDir || ''}")`
          );
        }
      },

      'astro:build:done': async ({ dir, logger }) => {
        if (!options.pages) {
          return;
        }

        const rawPages =
          typeof options.pages === 'function' ? await options.pages() : options.pages;

        if (!Array.isArray(rawPages) || rawPages.length === 0) {
          return;
        }

        const distDir = dir instanceof URL ? fileURLToPath(dir) : path.resolve(String(dir));
        const targetDir = outputDir ? path.join(distDir, outputDir) : distDir;
        const generator = createOgGenerator(options);

        let generatedCount = 0;

        for (const entry of rawPages) {
          if (!entry || typeof entry.slug !== 'string') continue;

          const cleanSlug = entry.slug
            .replace(/^\/+|\/+$/g, '')
            .replace(/\.(png|jpe?g|webp)$/i, '');
          if (!cleanSlug) continue;

          const cardProps = entry.props && typeof entry.props === 'object' ? entry.props : entry;
          const { buffer, ext } = await generator.generateWithMeta(cardProps);
          const outFile = path.resolve(targetDir, `${cleanSlug}.${ext}`);

          // Prevent path traversal outside targetDir
          const rel = path.relative(targetDir, outFile);
          if (rel.startsWith('..') || path.isAbsolute(rel)) {
            throw new Error(`[astro-og-satori] Invalid page slug "${entry.slug}" escapes outputDir.`);
          }

          fs.mkdirSync(path.dirname(outFile), { recursive: true });
          fs.writeFileSync(outFile, buffer);
          generatedCount += 1;
        }

        logger?.info?.(
          `[astro-og-satori] Generated ${generatedCount} Open Graph image(s) in ${outputDir || '.'}/`
        );
      },
    },
  };
}

export default astroOgSatori;
