export type BuiltinOgTheme =
  | 'amber'
  | 'indigo'
  | 'emerald'
  | 'cyan'
  | 'fuchsia'
  | 'blue'
  | 'violet';

export type OgTheme = BuiltinOgTheme | (string & {});

export type OgImageFormat = 'png' | 'jpeg' | 'webp';

export interface OgThemeColors {
  primary: string;
  light: string;
  dark: string;
  glow1: string;
  glow2: string;
  badgeBg: string;
  badgeBorder: string;
  buttonText: string;
}

export interface OgBrandConfig {
  /** Display name in the top-right header. Defaults to `'My Site'`. */
  name?: string;
  /** Domain shown beside the brand name. Defaults to `'example.com'`. */
  domain?: string;
  /** Optional tagline or location pin shown in the footer metadata bar. */
  tagline?: string;
  /** Default CTA pill text when not overridden by badge or card props. Defaults to `'Read Article'`. */
  ctaText?: string;
  /** Whether to render the vector emblem next to the brand name. Defaults to `true`. */
  showLogo?: boolean;
}

export interface OgFontDescriptor {
  name?: string;
  data: string | Buffer | Uint8Array | ArrayBuffer;
  weight?: number;
  style?: 'normal' | 'italic';
}

export interface OgFontMap {
  regular?: string | Buffer | Uint8Array | ArrayBuffer;
  semiBold?: string | Buffer | Uint8Array | ArrayBuffer;
  bold?: string | Buffer | Uint8Array | ArrayBuffer;
  400?: string | Buffer | Uint8Array | ArrayBuffer;
  600?: string | Buffer | Uint8Array | ArrayBuffer;
  700?: string | Buffer | Uint8Array | ArrayBuffer;
}

export interface OgRenderers {
  satori?: (element: any, options: any) => Promise<string> | string;
  Resvg?: new (svg: string, options?: any) => { render: () => { asPng: () => Uint8Array | Buffer } };
  sharp?: (input?: any) => any;
}

export interface OgGeneratorConfig {
  /** Brand identity shown on every generated card. */
  brand?: OgBrandConfig;
  /** Custom theme color palettes merged with `OG_THEMES`. */
  themes?: Record<string, OgThemeColors>;
  /** Output image format. Defaults to `'jpeg'` when `sharp` is available, falling back to `'png'`. */
  format?: OgImageFormat;
  /** Compression quality (`1–100`) for `'jpeg'` and `'webp'`. Defaults to `82`. */
  quality?: number;
  /** Card width in pixels. Defaults to `1200`. */
  width?: number;
  /** Card height in pixels. Defaults to `630`. */
  height?: number;
  /** Content-addressed disk cache directory. Defaults to `'.cache/astro-og-satori'`. */
  cacheDir?: string;
  /** Enable or disable persistent disk caching. Defaults to `true`. */
  cache?: boolean;
  /** Base directory used to resolve relative `photoPath` / `photoFilename` values. */
  photoDir?: string;
  /** Custom font files, buffers, or Satori font descriptors. Defaults to `@fontsource/inter`. */
  fonts?: OgFontDescriptor[] | OgFontMap;
  /** Optional dependency injection overrides for `satori`, `Resvg`, and `sharp`. */
  renderers?: OgRenderers;
}

export interface OgImageProps {
  title: string;
  description?: string;
  badge?: string;
  pubDate?: Date | string;
  updatedDate?: Date | string;
  readingTime?: string;
  tags?: string[];
  ctaText?: string;
  location?: string;
  photoPath?: string;
  photoFilename?: string;
  theme?: OgTheme;
}

export interface PolaroidThumbnail {
  base64: string;
  width: number;
  height: number;
}

export interface PolaroidOptions {
  sharp?: (input?: any) => any;
  cache?: Map<string, PolaroidThumbnail> | boolean;
  baseDir?: string;
  angle?: number;
}

export interface OgGenerateResult {
  buffer: Buffer;
  format: OgImageFormat;
  ext: 'png' | 'jpg' | 'webp';
  mimeType: string;
  cacheKey: string;
  cached: boolean;
}

export interface OgGenerator {
  generate: (props: OgImageProps) => Promise<Buffer>;
  generateWithMeta: (props: OgImageProps) => Promise<OgGenerateResult>;
  resolveFormat: () => Promise<{
    format: OgImageFormat;
    ext: 'png' | 'jpg' | 'webp';
    mimeType: string;
    sharpFn: ((input?: any) => any) | null;
  }>;
  computeCacheKey: (props: OgImageProps) => string;
}

export declare const OG_THEMES: Record<BuiltinOgTheme, OgThemeColors>;

export declare function resolveOgTheme(
  theme?: OgTheme,
  badge?: string,
  title?: string,
  customThemes?: Record<string, OgThemeColors>
): string;

export declare function formatOgDate(input?: Date | string): string | null;

export declare function createPolaroidThumbnail(
  imagePath: string,
  options?: PolaroidOptions
): Promise<PolaroidThumbnail | null>;

export declare function loadInterFonts(
  fontPaths?: OgFontDescriptor[] | OgFontMap
): Array<{ name: string; data: Buffer; weight: number; style: string }>;

export declare function buildOgCardVdom(
  props: OgImageProps,
  config?: OgGeneratorConfig,
  polaroid?: PolaroidThumbnail | null
): Record<string, any>;

export declare function computeOgCacheKey(
  props: OgImageProps,
  config?: OgGeneratorConfig
): string;

export declare function createOgGenerator(config?: OgGeneratorConfig): OgGenerator;
