const ALLOWED_TAGS = new Set<string>([
  'p',
  'br',
  'div',
  'span',
  'ul',
  'ol',
  'li',
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'code',
  'pre',
  'blockquote',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'a',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'hr'
]);

const VOID_TAGS = new Set<string>(['br', 'hr']);

const DANGEROUS_BLOCK_TAGS = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'form',
  'svg',
  'math',
  'template',
  'noscript'
];

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeHref(rawHref: string): string | undefined {
  const cleaned = rawHref
    .replace(/[\u0000-\u001f\u007f]+/g, '')
    .trim();

  if (!cleaned) {
    return undefined;
  }

  try {
    const parsed = new URL(cleaned);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    ) {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function extractHrefAttribute(attrChunk: string): string | undefined {
  const doubleQuoted = /\bhref\s*=\s*"([^"]*)"/i.exec(attrChunk);
  if (doubleQuoted) {
    return doubleQuoted[1];
  }
  const singleQuoted = /\bhref\s*=\s*'([^']*)'/i.exec(attrChunk);
  if (singleQuoted) {
    return singleQuoted[1];
  }
  const unquoted = /\bhref\s*=\s*([^\s"'=<>`]+)/i.exec(attrChunk);
  if (unquoted) {
    return unquoted[1];
  }
  return undefined;
}

/**
 * Sanitiza HTML proveniente de descripciones de Targetprocess mediante lista blanca
 * estricta de etiquetas y protocolos de enlace seguros, neutralizando XSS.
 */
export function sanitizeTpHtml(rawHtml: string | null | undefined): string {
  if (!rawHtml) {
    return '';
  }

  let output = rawHtml;

  // 1. Eliminar comentarios HTML
  output = output.replace(/<!--[\s\S]*?-->/g, '');

  // 2. Eliminar bloques completos peligrosos y su contenido interno
  for (const tag of DANGEROUS_BLOCK_TAGS) {
    const blockRegex = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, 'gi');
    const selfClosingRegex = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
    output = output.replace(blockRegex, '').replace(selfClosingRegex, '');
  }

  // 3. Filtrar etiquetas restantes contra la lista blanca
  output = output.replace(/<\/?([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g, (fullMatch, rawTagName: string, rawAttrs: string) => {
    const tagName = rawTagName.toLowerCase();
    const isClosing = fullMatch.startsWith('</');

    if (tagName === 'img' && !isClosing) {
      return '<span class="tp-media-chip" data-media="image">Imagen adjunta</span>';
    }

    if (!ALLOWED_TAGS.has(tagName)) {
      return '';
    }

    if (isClosing) {
      return VOID_TAGS.has(tagName) ? '' : `</${tagName}>`;
    }

    if (VOID_TAGS.has(tagName)) {
      return `<${tagName}>`;
    }

    if (tagName === 'a') {
      const rawHref = extractHrefAttribute(rawAttrs);
      const safeHref = rawHref ? sanitizeHref(rawHref) : undefined;
      if (!safeHref) {
        return '<a>';
      }
      return `<a href="${escapeAttribute(safeHref)}" target="_blank" rel="noopener noreferrer">`;
    }

    return `<${tagName}>`;
  });

  // 4. Eliminar cualquier esquema javascript: residual en texto de atributos escapados
  output = output.replace(/javascript\s*:/gi, '');

  return output.trim();
}
