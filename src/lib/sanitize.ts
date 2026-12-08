import DOMPurify from "dompurify";

/**
 * Security utility to sanitize HTML content before rendering via dangerouslySetInnerHTML.
 * Strips script tags, iframes, inline event handlers (including slash-delimited bypasses),
 * and javascript: pseudo-protocols while preserving legitimate rich-text formatting.
 */
export function sanitizeHtml(dirtyHtml: string | null | undefined): string {
  if (!dirtyHtml || typeof dirtyHtml !== "string") {
    return "";
  }

  // 1. Browser-side DOMPurify sanitization
  if (typeof window !== "undefined") {
    try {
      const purify = typeof DOMPurify.sanitize === "function" ? DOMPurify : (DOMPurify as any)(window);
      if (purify && typeof purify.sanitize === "function") {
        return purify.sanitize(dirtyHtml, {
          USE_PROFILES: { html: true },
          ADD_ATTR: ["target", "style", "class"],
        });
      }
    } catch {
      // Fall through to strict sanitizer
    }
  }

  // 2. Strict SSR / Fallback Multi-layer Sanitizer
  let clean = dirtyHtml;

  // Remove active content tags (including unclosed/nested forms)
  clean = clean.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  clean = clean.replace(/<(?:iframe|object|embed|svg|math|style|form|meta)\b[^>]*>(?:[\s\S]*?<\/(?:iframe|object|embed|svg|math|style|form)>)?/gi, "");

  // Remove inline event handlers (onload, onerror, onclick, etc.) with whitespace, slash, or quote delimiters
  clean = clean.replace(/[\s/\\"'`]+on[a-zA-Z0-9_]+\s*=\s*(?:'[^']*'|"[^"]*"|`[^`]*`|[^\s>]+)/gi, "");

  // Decode numeric entities inside URL attributes before checking dangerous schemes
  clean = clean.replace(/(href|src|xlink:href|action)\s*=\s*(['"]?)([^'">\s]+)([^>]*)/gi, (_m, attr, quote, urlVal, rest) => {
    const decoded = String(urlVal || "")
      .replace(/&#(\d+);?/g, (_e, dec) => String.fromCharCode(Number(dec) || 0))
      .replace(/&#x([0-9a-f]+);?/gi, (_e, hex) => String.fromCharCode(parseInt(hex, 16) || 0))
      .replace(/[\u0000-\u0020]+/g, "")
      .toLowerCase();
    if (decoded.startsWith("javascript:") || decoded.startsWith("vbscript:") || (decoded.startsWith("data:") && !decoded.startsWith("data:image/"))) {
      return `${attr}=${quote}about:blank#blocked:${quote}${rest}`;
    }
    return `${attr}=${quote}${urlVal}${rest}`;
  });

  return clean;
}
