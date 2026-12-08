/**
 * Tag-aware HTML sanitizer for server-side Puppeteer PDF rendering.
 * Strips executable <script>, <iframe>, <object>, and <embed> tags plus inline
 * on* event attributes and javascript:/vbscript: URIs WITHOUT corrupting
 * Base64 data:image/* payloads (letterheads, signatures, logos) or <style> CSS.
 */

const DANGEROUS_TAG_BLOCK_RE =
  /<(script|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>|<(script|iframe|object|embed)\b[^>]*\/?>/gi;

const STYLE_SPLIT_RE = /(<style\b[^>]*>[\s\S]*?<\/style\s*>)/gi;

const HTML_TAG_RE = /<([a-zA-Z][a-zA-Z0-9:-]*)(\s[^<>]*?)?(\/?)>/g;

const ATTR_TOKEN_RE =
  /([a-zA-Z_:@][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

function decodeUrlScheme(rawVal: string): string {
  return String(rawVal || "")
    .replace(/&#(\d+);?/g, (_m, dec) => String.fromCharCode(Number(dec) || 0))
    .replace(/&#x([0-9a-f]+);?/gi, (_m, hex) => String.fromCharCode(parseInt(hex, 16) || 0))
    .replace(/[\u0000-\u0020]+/g, "")
    .toLowerCase();
}

function sanitizeTagAttributes(rawAttrs: string): string {
  if (!rawAttrs) return "";

  const kept: string[] = [];
  ATTR_TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = ATTR_TOKEN_RE.exec(rawAttrs)) !== null) {
    const attrName = match[1];
    const lowerName = attrName.toLowerCase();

    // Strip inline DOM event handlers (onclick, onload, onerror, etc.)
    if (lowerName.startsWith("on") && lowerName.length > 2) {
      continue;
    }

    const dblVal = match[2];
    const sglVal = match[3];
    const bareVal = match[4];
    const hasValue = dblVal !== undefined || sglVal !== undefined || bareVal !== undefined;

    if (!hasValue) {
      kept.push(attrName);
      continue;
    }

    const quote = dblVal !== undefined ? '"' : sglVal !== undefined ? "'" : '"';
    let val = dblVal ?? sglVal ?? bareVal ?? "";

    if (
      lowerName === "href" ||
      lowerName === "src" ||
      lowerName === "xlink:href" ||
      lowerName === "action" ||
      lowerName === "formaction"
    ) {
      const normalized = decodeUrlScheme(val);
      if (
        normalized.startsWith("javascript:") ||
        normalized.startsWith("vbscript:") ||
        (normalized.startsWith("data:") && !normalized.startsWith("data:image/"))
      ) {
        val = "about:blank#blocked:";
      }
    }

    kept.push(`${attrName}=${quote}${val}${quote}`);
  }

  return kept.length > 0 ? " " + kept.join(" ") : "";
}

export function sanitizeReportPdfHtml(html: string): string {
  if (!html || typeof html !== "string") {
    return "";
  }

  const withoutDangerousTags = html.replace(DANGEROUS_TAG_BLOCK_RE, "");
  const parts = withoutDangerousTags.split(STYLE_SPLIT_RE);

  return parts
    .map((segment, idx) => {
      // Preserve <style>...</style> contents verbatim
      if (idx % 2 === 1) {
        return segment;
      }

      return segment.replace(HTML_TAG_RE, (_full, tagName: string, attrs = "", selfClose = "") => {
        const cleanAttrs = sanitizeTagAttributes(attrs);
        const tail = selfClose ? " /" : "";
        return `<${tagName}${cleanAttrs}${tail}>`;
      });
    })
    .join("");
}

/**
 * Validates whether a Chromium sub-resource request inside PDF rendering is safe.
 * Allows data:/blob:/about:blank, same-origin static assets (fonts/css/images),
 * and public HTTPS images/fonts while strictly blocking SSRF & active scripts.
 */
export function isSafePdfSubresourceRequest(
  rawUrl: string,
  resourceType: string,
  allowedAppHosts: string[] = []
): boolean {
  const url = (rawUrl || "").trim();
  const lower = url.toLowerCase();

  if (
    lower === "about:blank" ||
    lower.startsWith("blob:") ||
    (lower.startsWith("data:") &&
      !lower.startsWith("data:text/html") &&
      !lower.startsWith("data:text/javascript") &&
      !lower.startsWith("data:application/javascript"))
  ) {
    return true;
  }

  // Block dangerous schemes unconditionally
  if (
    lower.startsWith("file:") ||
    lower.startsWith("gopher:") ||
    lower.startsWith("ftp:") ||
    lower.startsWith("ws:") ||
    lower.startsWith("wss:") ||
    lower.startsWith("javascript:") ||
    lower.startsWith("vbscript:")
  ) {
    return false;
  }

  // Only allow passive style/font/image fetches over HTTP(S)
  const passiveTypes = new Set(["stylesheet", "font", "image", "other"]);
  if (resourceType && !passiveTypes.has(resourceType.toLowerCase())) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }

  const hostname = parsed.hostname.toLowerCase();

  // Always block cloud metadata & link-local SSRF targets
  if (
    hostname === "169.254.169.254" ||
    hostname.startsWith("169.254.") ||
    hostname === "metadata.google.internal" ||
    hostname === "metadata" ||
    hostname === "0.0.0.0" ||
    hostname === "::1" ||
    hostname === "[::1]"
  ) {
    return false;
  }

  // Allow Next.js static assets & images from the application's own host
  const hostWithPort = parsed.host.toLowerCase();
  const isOwnHost = allowedAppHosts.some((h) => h === hostWithPort || h === hostname);
  if (isOwnHost && (parsed.pathname.startsWith("/_next/static/") || resourceType === "font" || resourceType === "image" || resourceType === "stylesheet")) {
    return true;
  }

  // Block private RFC1918 & loopback hosts for external URLs
  if (
    hostname === "localhost" ||
    hostname.startsWith("127.") ||
    hostname.startsWith("10.") ||
    hostname.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname) ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    // Only allow static app assets or Laravel /storage/ image files in local dev
    return (
      parsed.protocol === "http:" &&
      (hostname === "localhost" || hostname === "127.0.0.1") &&
      (parsed.pathname.startsWith("/_next/static/") || parsed.pathname.startsWith("/storage/")) &&
      (resourceType === "image" || resourceType === "font" || resourceType === "stylesheet")
    );
  }

  return parsed.protocol === "https:" || (resourceType === "image" || resourceType === "font");
}
