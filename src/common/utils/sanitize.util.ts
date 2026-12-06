export function sanitizePlainText(input: string): string {
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
    .trim();
}

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'h2',
  'h3',
  'h4',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
  'img',
  'hr',
  'code',
  'pre',
]);

function isSafeHref(raw: string): boolean {
  const val = raw.trim().toLowerCase();
  return (
    val.startsWith('https://') ||
    val.startsWith('http://') ||
    val.startsWith('mailto:') ||
    val.startsWith('tel:') ||
    val.startsWith('/')
  );
}

function isSafeImgSrc(raw: string): boolean {
  const val = raw.trim().toLowerCase();
  return (
    val.startsWith('https://') ||
    val.startsWith('http://') ||
    val.startsWith('/uploads/') ||
    val.startsWith('/images/')
  );
}

/**
 * Strict allowlist HTML sanitizer for editorial news & announcement content.
 * Preserves plain-text paragraphs cleanly while allowing safe rich formatting tags.
 */
export function sanitizeRichHtml(input: string): string {
  if (!input) return '';

  let cleaned = input
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(
      /<(script|style|iframe|object|embed|form|input|button|textarea|select|svg|math|meta|link)[\s\S]*?>[\s\S]*?<\/\1>/gi,
      '',
    )
    .replace(
      /<(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link)[^>]*\/?>/gi,
      '',
    );

  cleaned = cleaned.replace(
    /<\/?([a-zA-Z0-9-]+)([^>]*)>/g,
    (fullMatch, rawTag: string, rawAttrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) {
        return '';
      }

      const isClosing = fullMatch.startsWith('</');
      if (isClosing) {
        if (tag === 'br' || tag === 'hr' || tag === 'img') return '';
        return `</${tag}>`;
      }

      if (tag === 'a') {
        const hrefMatch = rawAttrs.match(
          /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i,
        );
        const href = (
          hrefMatch?.[1] ||
          hrefMatch?.[2] ||
          hrefMatch?.[3] ||
          ''
        ).trim();
        if (!href || !isSafeHref(href)) {
          return '<a>';
        }
        const escapedHref = href.replace(/"/g, '&quot;');
        return `<a href="${escapedHref}" target="_blank" rel="noopener noreferrer">`;
      }

      if (tag === 'img') {
        const srcMatch = rawAttrs.match(
          /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i,
        );
        const altMatch = rawAttrs.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        const src = (
          srcMatch?.[1] ||
          srcMatch?.[2] ||
          srcMatch?.[3] ||
          ''
        ).trim();
        if (!src || !isSafeImgSrc(src)) {
          return '';
        }
        const alt = (altMatch?.[1] || altMatch?.[2] || 'Dokumentasi SMK Marhas')
          .replace(/"/g, '&quot;')
          .slice(0, 180);
        const escapedSrc = src.replace(/"/g, '&quot;');
        return `<img src="${escapedSrc}" alt="${alt}" loading="lazy" />`;
      }

      if (tag === 'br' || tag === 'hr') {
        return `<${tag} />`;
      }

      return `<${tag}>`;
    },
  );

  return cleaned.trim();
}
