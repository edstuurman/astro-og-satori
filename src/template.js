import { getOgThemeColors, resolveOgTheme } from './themes.js';

const UTC_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/**
 * Format a Date object or date string into `"MMM D, YYYY"` (e.g. `"Oct 27, 2026"`).
 *
 * @param {Date | string} [input]
 * @returns {string | null}
 */
export function formatOgDate(input) {
  if (!input) return null;
  const dateObj = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(dateObj.getTime())) return null;
  return UTC_DATE_FORMATTER.format(dateObj);
}

function renderMetaIcon(icon, color = '#f59e0b') {
  if (icon === 'calendar') {
    return {
      type: 'svg',
      props: {
        width: '16',
        height: '16',
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: color,
        strokeWidth: '2',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        style: { display: 'flex' },
        children: [
          { type: 'rect', props: { x: '3', y: '4', width: '18', height: '18', rx: '2', ry: '2' } },
          { type: 'line', props: { x1: '16', y1: '2', x2: '16', y2: '6' } },
          { type: 'line', props: { x1: '8', y1: '2', x2: '8', y2: '6' } },
          { type: 'line', props: { x1: '3', y1: '10', x2: '21', y2: '10' } },
        ],
      },
    };
  }
  if (icon === 'clock') {
    return {
      type: 'svg',
      props: {
        width: '16',
        height: '16',
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: color,
        strokeWidth: '2',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        style: { display: 'flex' },
        children: [
          { type: 'circle', props: { cx: '12', cy: '12', r: '10' } },
          { type: 'polyline', props: { points: '12,6 12,12 16,14' } },
        ],
      },
    };
  }
  if (icon === 'pin') {
    return {
      type: 'svg',
      props: {
        width: '16',
        height: '16',
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: color,
        strokeWidth: '2',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        style: { display: 'flex' },
        children: [
          { type: 'path', props: { d: 'M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z' } },
          { type: 'circle', props: { cx: '12', cy: '10', r: '3' } },
        ],
      },
    };
  }
  if (icon === 'refresh') {
    return {
      type: 'svg',
      props: {
        width: '16',
        height: '16',
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: color,
        strokeWidth: '2',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        style: { display: 'flex' },
        children: [
          { type: 'path', props: { d: 'M23 4v6h-6' } },
          { type: 'path', props: { d: 'M1 20v-6h6' } },
          { type: 'path', props: { d: 'M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15' } },
        ],
      },
    };
  }
  return null;
}

function renderArrowRightIcon() {
  return {
    type: 'svg',
    props: {
      width: '18',
      height: '18',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: '2.5',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      style: { display: 'flex' },
      children: [
        { type: 'line', props: { x1: '5', y1: '12', x2: '19', y2: '12' } },
        { type: 'polyline', props: { points: '12 5 19 12 12 19' } },
      ],
    },
  };
}

/**
 * Resolve CTA button label from explicit CTA override, badge category, or brand default.
 *
 * @param {string} [badge]
 * @param {string} [customCta]
 * @param {string} [brandCta]
 * @returns {string}
 */
export function resolveCtaLabel(badge, customCta, brandCta = 'Read Article') {
  if (customCta) return customCta;
  if (!badge) return brandCta;
  const b = badge.toLowerCase();
  if (b.includes('photograph')) return 'View Photo';
  if (b.includes('engineering article')) return 'Read Article';
  if (b.includes('status-update') || b.includes('changelog') || b.includes('stream')) return 'See Note';
  if (b.includes('gallery') || b.includes('photography')) return 'View Gallery';
  if (b.includes('topic')) return 'Explore Topic';
  if (b.includes('profile')) return 'View Profile';
  if (b.includes('contact') || b.includes('direct connect')) return 'Get in Touch';
  return brandCta;
}

/**
 * Build the 1200×630 Satori virtual DOM structure for an Open Graph social card.
 *
 * @param {object} props
 * @param {object} [config]
 * @param {object | null} [polaroid]
 * @returns {object}
 */
export function buildOgCardVdom(props, config = {}, polaroid = null) {
  const {
    title = '',
    description,
    badge = 'Article',
    pubDate,
    updatedDate,
    readingTime,
    tags = [],
    ctaText,
    theme,
    location,
  } = props || {};

  const brand = {
    name: 'My Site',
    domain: 'example.com',
    tagline: undefined,
    ctaText: 'Read Article',
    showLogo: true,
    ...(config?.brand || {}),
  };

  const width = config?.width ?? 1200;
  const height = config?.height ?? 630;
  const customThemes = config?.themes;

  const activeTheme = resolveOgTheme(theme, badge, title, customThemes);
  const t = getOgThemeColors(activeTheme, customThemes);

  // Responsive font size based on title length and Polaroid layout
  const titleLen = String(title).length;
  let titleFontSize = '48px';
  if (polaroid) {
    if (titleLen < 26) titleFontSize = '46px';
    else if (titleLen > 48) titleFontSize = '36px';
    else titleFontSize = '40px';
  } else {
    if (titleLen < 32) titleFontSize = '56px';
    else if (titleLen > 72) titleFontSize = '40px';
  }

  const formattedPub = formatOgDate(pubDate);
  const formattedUpd = formatOgDate(updatedDate);
  const showUpdated = formattedUpd && formattedUpd !== formattedPub;

  const metaItems = [];
  if (formattedPub) metaItems.push({ icon: 'calendar', label: formattedPub });
  if (showUpdated) metaItems.push({ icon: 'refresh', label: `Updated ${formattedUpd}` });
  if (readingTime) metaItems.push({ icon: 'clock', label: readingTime });
  const pinLabel = location ?? brand.tagline;
  if (pinLabel) metaItems.push({ icon: 'pin', label: pinLabel });

  const ctaLabel = resolveCtaLabel(badge, ctaText, brand.ctaText);

  return {
    type: 'div',
    props: {
      style: {
        width: `${width}px`,
        height: `${height}px`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '56px 64px',
        backgroundColor: '#090d16',
        backgroundImage: `
          radial-gradient(circle at 88% 12%, ${t.glow1} 0%, ${t.glow2} 35%, transparent 70%),
          radial-gradient(circle at 10% 95%, ${t.glow1} 0%, transparent 60%)
        `,
        fontFamily: 'Inter',
        color: '#f8fafc',
        boxSizing: 'border-box',
        position: 'relative',
      },
      children: [
        // Top glowing accent border flare line
        {
          type: 'div',
          props: {
            style: {
              position: 'absolute',
              top: 0,
              left: '60px',
              right: '60px',
              height: '3px',
              backgroundImage: `linear-gradient(90deg, transparent 0%, ${t.light} 30%, ${t.dark} 60%, transparent 100%)`,
              borderRadius: '2px',
            },
          },
        },
        // Top row: Category badge & Brand header
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              width: '100%',
            },
            children: [
              // Badge Pill
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 18px',
                    borderRadius: '9999px',
                    backgroundColor: t.badgeBg,
                    border: `1px solid ${t.badgeBorder}`,
                    color: t.light,
                    fontSize: '15px',
                    fontWeight: 600,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                  },
                  children: [
                    {
                      type: 'div',
                      props: {
                        style: {
                          width: '8px',
                          height: '8px',
                          borderRadius: '9999px',
                          backgroundColor: t.primary,
                        },
                      },
                    },
                    badge,
                  ],
                },
              },
              // Site Brand Header
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    color: '#e2e8f0',
                    fontSize: '15px',
                    fontWeight: 600,
                    letterSpacing: '0.18em',
                  },
                  children: [
                    brand.showLogo !== false
                      ? {
                          type: 'svg',
                          props: {
                            width: '20',
                            height: '20',
                            viewBox: '0 0 24 24',
                            fill: 'none',
                            style: { display: 'flex' },
                            children: [
                              {
                                type: 'polygon',
                                props: {
                                  points: '12,2 15,12 9,12',
                                  fill: t.primary,
                                },
                              },
                              {
                                type: 'polygon',
                                props: {
                                  points: '12,22 9,12 15,12',
                                  fill: 'none',
                                  stroke: '#cbd5e1',
                                  strokeWidth: '1.5',
                                },
                              },
                            ],
                          },
                        }
                      : null,
                    brand.name,
                    brand.domain
                      ? {
                          type: 'span',
                          props: {
                            style: { color: '#64748b', fontWeight: 400, letterSpacing: 'normal' },
                            children: `•  ${brand.domain}`,
                          },
                        }
                      : null,
                  ].filter(Boolean),
                },
              },
            ],
          },
        },
        // Middle block: Title & Description (with Dutch-angle Polaroid on right if present)
        polaroid
          ? {
              type: 'div',
              props: {
                style: {
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  width: '100%',
                  gap: '36px',
                  margin: 'auto 0',
                },
                children: [
                  {
                    type: 'div',
                    props: {
                      style: {
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '16px',
                        flex: 1,
                        maxWidth: '620px',
                      },
                      children: [
                        {
                          type: 'h1',
                          props: {
                            style: {
                              fontSize: titleFontSize,
                              fontWeight: 700,
                              lineHeight: 1.15,
                              color: '#ffffff',
                              margin: 0,
                              letterSpacing: '-0.025em',
                            },
                            children: title,
                          },
                        },
                        description
                          ? {
                              type: 'p',
                              props: {
                                style: {
                                  fontSize: '19px',
                                  fontWeight: 400,
                                  lineHeight: 1.45,
                                  color: '#94a3b8',
                                  margin: 0,
                                },
                                children: description,
                              },
                            }
                          : null,
                      ].filter(Boolean),
                    },
                  },
                  {
                    type: 'div',
                    props: {
                      style: {
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      },
                      children: [
                        {
                          type: 'img',
                          props: {
                            src: polaroid.base64,
                            width: polaroid.width,
                            height: polaroid.height,
                            style: { display: 'flex' },
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            }
          : {
              type: 'div',
              props: {
                style: {
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '18px',
                  maxWidth: '1070px',
                  margin: 'auto 0',
                },
                children: [
                  {
                    type: 'h1',
                    props: {
                      style: {
                        fontSize: titleFontSize,
                        fontWeight: 700,
                        lineHeight: 1.18,
                        color: '#ffffff',
                        margin: 0,
                        letterSpacing: '-0.025em',
                      },
                      children: title,
                    },
                  },
                  description
                    ? {
                        type: 'p',
                        props: {
                          style: {
                            fontSize: '22px',
                            fontWeight: 400,
                            lineHeight: 1.48,
                            color: '#94a3b8',
                            margin: 0,
                          },
                          children: description,
                        },
                      }
                    : null,
                ].filter(Boolean),
              },
            },
        // Bottom row: Metadata & CTA Button
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingTop: '22px',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              width: '100%',
            },
            children: [
              // Left: metadata items and tag chips
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    color: '#cbd5e1',
                    fontSize: '15px',
                    fontWeight: 500,
                  },
                  children: [
                    ...metaItems
                      .flatMap((item, i) => [
                        i > 0
                          ? {
                              type: 'span',
                              props: {
                                style: { color: '#475569', margin: '0 2px' },
                                children: '•',
                              },
                            }
                          : null,
                        {
                          type: 'div',
                          props: {
                            style: {
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                            },
                            children: [renderMetaIcon(item.icon, t.primary), item.label].filter(Boolean),
                          },
                        },
                      ])
                      .filter(Boolean),
                    ...(tags && tags.length > 0
                      ? [
                          metaItems.length > 0
                            ? {
                                type: 'span',
                                props: {
                                  style: { color: '#475569', margin: '0 2px' },
                                  children: '•',
                                },
                              }
                            : null,
                          ...tags.slice(0, 2).map((tag) => ({
                            type: 'div',
                            props: {
                              style: {
                                padding: '4px 10px',
                                borderRadius: '6px',
                                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                                border: `1px solid ${t.badgeBorder}`,
                                color: t.light,
                                fontSize: '13px',
                                fontWeight: 600,
                              },
                              children: `#${tag}`,
                            },
                          })),
                        ].filter(Boolean)
                      : []),
                  ],
                },
              },
              // Right: Themed Call-to-Action button
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '12px 24px',
                    borderRadius: '9999px',
                    backgroundImage: `linear-gradient(135deg, ${t.light} 0%, ${t.primary} 60%, ${t.dark} 100%)`,
                    color: t.buttonText,
                    fontSize: '16px',
                    fontWeight: 700,
                    boxShadow: `0 4px 20px ${t.glow1}`,
                    letterSpacing: '0.02em',
                    flexShrink: 0,
                  },
                  children: [ctaLabel, renderArrowRightIcon()],
                },
              },
            ],
          },
        },
      ],
    },
  };
}
