import type { OgGeneratorConfig, OgImageProps } from './index.js';

export interface OgPageEntry extends Partial<OgImageProps> {
  /** Output slug relative to `outputDir` (e.g. `'home'` or `'blog/hello-world'`). */
  slug: string;
  /** Optional nested props object; if omitted, properties on the entry itself are used. */
  props?: OgImageProps;
}

export interface AstroOgSatoriOptions extends OgGeneratorConfig {
  /** Subdirectory inside `dist/` where pre-generated cards are written. Defaults to `'og'`. */
  outputDir?: string;
  /** Static list or async resolver of pages to pre-generate during `astro:build:done`. */
  pages?: OgPageEntry[] | (() => Promise<OgPageEntry[]> | OgPageEntry[]);
}

export interface AstroIntegration {
  name: string;
  hooks: {
    'astro:config:setup'?: (options: {
      logger?: { info?: (message: string) => void; warn?: (message: string) => void };
      [key: string]: any;
    }) => void | Promise<void>;
    'astro:build:done'?: (options: {
      dir: URL | string;
      logger?: { info?: (message: string) => void; warn?: (message: string) => void };
      [key: string]: any;
    }) => void | Promise<void>;
    [key: string]: ((...args: any[]) => any) | undefined;
  };
}

/**
 * Optional Astro integration for `astro-og-satori`.
 *
 * Pre-generates Open Graph cards into `dist/<outputDir>/<slug>.<ext>` when `pages`
 * is provided, or operates as a clean no-op when projects use dynamic `src/pages/og/[...slug].ts` routes.
 */
export function astroOgSatori(options?: AstroOgSatoriOptions): AstroIntegration;

export default astroOgSatori;
