# astro-og-satori

Build-time Open Graph social card generator and optional Astro integration powered by **Satori**, **@resvg/resvg-js**, and optional **Sharp** compression—with a content-addressed SHA-256 disk cache and zero runtime dependencies.

## Features

- **Zero runtime dependencies**: Ships pure ESM modules (`satori`, `@resvg/resvg-js`, `sharp`, `astro`, and `@fontsource/inter` are peer dependencies).
- **Content-addressed disk cache**: Computes deterministic SHA-256 cache keys over layout, brand config, theme, dates, tags, and image format, writing atomically via temporary files.
- **Flexible output formats**: Produces `jpeg` (`q=82`, `mozjpeg`) or `webp` when `sharp` is installed, and falls back cleanly to `png` when `sharp` is omitted or `format: 'png'` is configured.
- **7 built-in color themes + custom palettes**: `amber`, `indigo`, `emerald`, `cyan`, `fuchsia`, `blue`, and `violet` with badge/title auto-inference or custom theme overrides.
- **Optional Dutch-angle Polaroid thumbnails**: Automatically generates a tilted `-3.5°` framed Polaroid with soft drop shadow when `photoPath` is supplied and `sharp` is installed.
- **Two ways to use with Astro**:
  1. Dynamic `src/pages/og/[...slug].jpg.ts` endpoint via `createOgGenerator()`.
  2. Build-time `astroOgSatori({ pages })` integration writing directly into `dist/<outputDir>/<slug>.<ext>`.

## Installation

```bash
npm install astro-og-satori satori @resvg/resvg-js @fontsource/inter
```

For compressed JPEG/WebP output and Polaroid photo thumbnails (recommended):

```bash
npm install sharp
```

## Quick Start: Astro Endpoint (`src/pages/og/[...slug].ts`)

```ts
import type { APIRoute } from 'astro';
import { createOgGenerator } from 'astro-og-satori';

const og = createOgGenerator({
  brand: {
    name: 'Acme Engineering',
    domain: 'acme.example.com',
    ctaText: 'Read Article',
  },
  cacheDir: '.cache/og-images',
});

export async function getStaticPaths() {
  return [
    {
      params: { slug: 'hello-world' },
      props: {
        badge: 'Engineering Article',
        title: 'Zero-Downtime Edge Migrations',
        description: 'Lessons from moving static workloads across regions.',
        pubDate: '2026-10-27',
        readingTime: '6 min read',
        tags: ['Architecture', 'Edge'],
        theme: 'cyan',
      },
    },
  ];
}

export const GET: APIRoute = async ({ props }) => {
  const { buffer, mimeType } = await og.generateWithMeta(props as any);
  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': mimeType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
```

## Quick Start: Astro Integration (`astro.config.mjs`)

Use `astroOgSatori` to pre-generate cards straight into `dist/og/` during `astro build`:

```js
import { defineConfig } from 'astro/config';
import { astroOgSatori } from 'astro-og-satori/astro';

export default defineConfig({
  integrations: [
    astroOgSatori({
      outputDir: 'og',
      brand: {
        name: 'My Site',
        domain: 'example.com',
      },
      pages: [
        { slug: 'home', title: 'Welcome to My Site', badge: 'Home', theme: 'amber' },
        { slug: 'blog/intro', title: 'Getting Started', badge: 'Engineering Article' },
      ],
    }),
  ],
});
```

## API Reference

### `createOgGenerator(config?)` (`astro-og-satori`)

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `brand` | `OgBrandConfig` | `{ name: 'My Site', domain: 'example.com', ctaText: 'Read Article' }` | Brand label, domain, optional `tagline`, `ctaText`, and `showLogo`. |
| `themes` | `Record<string, OgThemeColors>` | `undefined` | Custom themes merged with `OG_THEMES`. |
| `format` | `'png' \| 'jpeg' \| 'webp'` | `'jpeg'` (or `'png'` without `sharp`) | Output format. |
| `quality` | `number` | `82` | JPEG/WebP encoding quality (`1–100`). |
| `width` / `height` | `number` | `1200` / `630` | Output image dimensions. |
| `cacheDir` | `string` | `'.cache/astro-og-satori'` | Disk cache directory (persist across CI builds). |
| `cache` | `boolean` | `true` | Enable or disable content-addressed disk caching. |
| `photoDir` | `string` | `process.cwd()` | Base path for relative `photoPath` / `photoFilename` values. |
| `fonts` | `OgFontDescriptor[] \| OgFontMap` | `@fontsource/inter` | Custom font file paths or buffers. |
| `renderers` | `OgRenderers` | dynamic imports | Optional injected `{ satori, Resvg, sharp }` implementations. |

### Helper Exports

- `computeOgCacheKey(props, config?)`: Compute the deterministic SHA-256 cache key.
- `buildOgCardVdom(props, config?, polaroid?)`: Build the raw Satori virtual DOM tree.
- `OG_THEMES` / `resolveOgTheme(theme?, badge?, title?, customThemes?)`: Built-in color themes and resolver.
- `loadInterFonts(fontPaths?)`: Load & cache font buffers from `@fontsource/inter` or custom paths.
- `createPolaroidThumbnail(imagePath, options?)`: Generate a rotated Polaroid thumbnail via `sharp` (returns `null` if unavailable).
- `astroOgSatori(options?)` (`astro-og-satori/astro`): Optional Astro integration.

## License

[MIT](./LICENSE) © Edouard Stuurman
