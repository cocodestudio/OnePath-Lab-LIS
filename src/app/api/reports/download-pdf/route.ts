import { NextRequest, NextResponse } from "next/server";
import puppeteer from "puppeteer-core";
import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import { sanitizeReportPdfHtml, isSafePdfSubresourceRequest } from "@/lib/pdf-html-sanitize";

function findChromeExecutable(): string {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) {
    return process.env.CHROME_BIN;
  }

  if (process.platform === "win32") {
    const programFiles = process.env.ProgramFiles || "C:\\Program Files";
    const programFilesX86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
    const localAppData = process.env.LOCALAPPDATA || "";

    const candidates = [
      path.join(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(programFilesX86, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"),
      path.join(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
      path.join(localAppData, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(localAppData, "Microsoft", "Edge", "Application", "msedge.exe"),
    ];

    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
  } else if (process.platform === "linux") {
    const candidates = [
      "/usr/bin/google-chrome",
      "/usr/bin/google-chrome-stable",
      "/usr/bin/chromium-browser",
      "/usr/bin/chromium",
      "/snap/bin/chromium",
    ];

    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
  } else if (process.platform === "darwin") {
    const candidates = [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ];

    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
  }

  throw new Error("No compatible Chrome, Chromium, or Edge executable found on the host system.");
}

// In-memory cache for compiled static CSS so disk is not read on every download request
let cachedStaticCss: string | null = null;
function getLocalStaticCss(): string {
  if (cachedStaticCss !== null) {
    return cachedStaticCss;
  }

  try {
    const candidates = [
      path.join(process.cwd(), ".next", "static", "css"),
      path.join(process.cwd(), "..", ".next", "static", "css"),
    ];

    for (const cssDir of candidates) {
      if (fs.existsSync(cssDir)) {
        let combined = "";
        const readDirRecursive = (dir: string) => {
          const entries = fs.readdirSync(dir, { withFileTypes: true });
          for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
              readDirRecursive(fullPath);
            } else if (entry.isFile() && entry.name.endsWith(".css")) {
              try {
                combined += fs.readFileSync(fullPath, "utf-8") + "\n";
              } catch {}
            }
          }
        };
        readDirRecursive(cssDir);
        if (combined.trim().length > 0) {
          cachedStaticCss = combined;
          return combined;
        }
      }
    }
  } catch (e) {
    console.warn("Could not read local static CSS directory:", e);
  }
  cachedStaticCss = "";
  return "";
}

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

// Disk Cache Directory for pre-generated vector PDFs (use OS tmpdir so Vercel Lambda /tmp is writable)
const CACHE_DIR = path.join(os.tmpdir(), ".cache", "reports-pdf");
let lastCachePruneTime = 0;
function ensureCacheDir() {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
    const now = Date.now();
    // Prune stale cache entries older than 30 days at most once every 6 hours
    if (now - lastCachePruneTime > 6 * 3600 * 1000) {
      lastCachePruneTime = now;
      const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
      const files = fs.readdirSync(CACHE_DIR);
      for (const file of files) {
        if (file.endsWith(".pdf")) {
          const filePath = path.join(CACHE_DIR, file);
          try {
            const stat = fs.statSync(filePath);
            if (now - stat.mtimeMs > MAX_AGE_MS) {
              fs.unlinkSync(filePath);
            }
          } catch {}
        }
      }
    }
  } catch {}
}

// In-memory deduplication map: prevents concurrent duplicate renders for the same report
const inflightGenerations = new Map<string, Promise<Buffer>>();

// Concurrency Semaphore: Limits max concurrent Chromium instances to prevent Out-Of-Memory server spikes
const MAX_CONCURRENT_CHROMIUM = 2;
let activeChromiumSlots = 0;
const waitingSlots: (() => void)[] = [];

async function acquireSlot(): Promise<() => void> {
  if (activeChromiumSlots < MAX_CONCURRENT_CHROMIUM) {
    activeChromiumSlots++;
    return () => releaseSlot();
  }
  await new Promise<void>((resolve) => waitingSlots.push(resolve));
  activeChromiumSlots++;
  return () => releaseSlot();
}

function releaseSlot() {
  activeChromiumSlots = Math.max(0, activeChromiumSlots - 1);
  const next = waitingSlots.shift();
  if (next) {
    next();
  }
}

// Warm Chromium Instance Pool: Keeps browser hot for instant page generation, auto-closes after 90s idle
let warmBrowser: any = null;
let warmBrowserIdleTimer: NodeJS.Timeout | null = null;

function resetWarmBrowserTimer() {
  if (warmBrowserIdleTimer) {
    clearTimeout(warmBrowserIdleTimer);
  }
  // Auto-close after 90 seconds of inactivity to release all RAM (0 MB idle footprint)
  warmBrowserIdleTimer = setTimeout(async () => {
    if (warmBrowser) {
      try {
        await warmBrowser.close();
      } catch {}
      warmBrowser = null;
    }
  }, 90000);
}

async function getOrLaunchBrowser(): Promise<any> {
  if (warmBrowser && warmBrowser.isConnected && warmBrowser.isConnected()) {
    resetWarmBrowserTimer();
    return warmBrowser;
  }

  if (warmBrowser) {
    try {
      await warmBrowser.close();
    } catch {}
    warmBrowser = null;
  }

  let chromePath: string | undefined;
  let isServerlessChromium = false;
  let launchArgs = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--no-first-run",
    "--no-zygote",
    "--font-render-hinting=none",
    "--disable-extensions",
    "--disable-background-networking",
    "--disable-sync",
    "--disable-default-apps",
    "--no-default-browser-check",
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-breakpad",
    "--disable-component-extensions-with-background-pages",
    "--disable-ipc-flooding-protection",
    "--mute-audio",
    "--hide-scrollbars",
  ];

  try {
    chromePath = findChromeExecutable();
  } catch (e) {
    isServerlessChromium = true;
    try {
      const chromium = (await import("@sparticuz/chromium")).default;
      // Disable heavy SwiftShader WebGL extraction for 2x faster cold starts in serverless Linux
      chromium.setGraphicsMode = false;
      const arch = process.arch === "arm64" ? "arm64" : "x64";
      const packUrl = `https://github.com/Sparticuz/chromium/releases/download/v153.0.0/chromium-v153.0.0-pack.${arch}.tar`;
      const localChromiumBin = path.join(process.cwd(), "node_modules", "@sparticuz", "chromium", "bin");
      if (fs.existsSync(localChromiumBin)) {
        // Guaranteed zero-network bundled path traced via next.config.mjs outputFileTracingIncludes
        chromePath = await chromium.executablePath(localChromiumBin);
      } else {
        try {
          chromePath = await chromium.executablePath();
        } catch {
          chromePath = await chromium.executablePath(packUrl);
        }
      }
      launchArgs = [
        ...chromium.args.filter((arg: string) => !arg.startsWith("--headless")),
        "--font-render-hinting=none",
      ];
    } catch (e2: any) {
      console.error("Sparticuz chromium launch error:", e2);
      throw new Error(e2?.message || "No compatible Chrome, Chromium, or Edge executable found on the host system.");
    }
  }

  warmBrowser = await puppeteer.launch({
    executablePath: chromePath,
    // @sparticuz/chromium v153+ only bundles chrome-headless-shell; using headless: true passes --headless=new and crashes
    headless: isServerlessChromium ? "shell" : true,
    args: launchArgs,
    timeout: 15000,
  });

  warmBrowser.on("disconnected", () => {
    warmBrowser = null;
  });

  resetWarmBrowserTimer();
  return warmBrowser;
}

/**
 * Isolated Chromium Vector PDF Renderer.
 * Preserves 100% of pristine A4 typography, borders, logos, and vector alignment.
 */
async function renderPdfWithChrome(html: string, allowedAppHosts: string[] = []): Promise<Buffer> {
  const release = await acquireSlot();
  let page: any = null;

  try {
    const browser = await getOrLaunchBrowser();
    page = await browser.newPage();

    // Security Hardening: Disable script execution and allow only safe sub-resources (fonts, images, inline assets)
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on("request", (interceptedReq: any) => {
      const url = interceptedReq.url() || "";
      const lowerUrl = url.toLowerCase();
      if (lowerUrl.startsWith("file:") || lowerUrl.includes("169.254.169.254")) {
        interceptedReq.abort();
        return;
      }
      const resourceType = typeof interceptedReq.resourceType === "function" ? interceptedReq.resourceType() : "";
      if (isSafePdfSubresourceRequest(url, resourceType, allowedAppHosts)) {
        interceptedReq.continue();
      } else {
        interceptedReq.abort();
      }
    });

    // Emulate exact A4 viewport at 1x scale (page.pdf exports crisp infinite-res vectors without 4x buffer bloat)
    await page.setViewport({
      width: 794,
      height: 1123,
      deviceScaleFactor: 1,
    });

    // Tag-aware sanitization: strips scripts/on* handlers without corrupting Base64 images or <style> CSS
    const sanitizedHtml = sanitizeReportPdfHtml(html);

    // Load full HTML content and wait for inlined styles/images/fonts without JS timers (setJavaScriptEnabled(false) blocks setTimeout inside page.evaluate)
    await page.setContent(sanitizedHtml, {
      waitUntil: "load",
      timeout: 12000,
    });

    // Only inject server-disk CSS if caller did not already inline compiled Next.js stylesheets
    if (!sanitizedHtml.includes('data-inlined="link"')) {
      const localCss = getLocalStaticCss();
      if (localCss) {
        await page.addStyleTag({ content: localCss });
      }
    }

    // Export pure vector PDF matching A4 exactly (210mm x 297mm)
    const rawBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: {
        top: "0px",
        right: "0px",
        bottom: "0px",
        left: "0px",
      },
      preferCSSPageSize: true,
    });

    return Buffer.from(rawBuffer);
  } finally {
    if (page) {
      try {
        await page.close();
      } catch {}
    }
    release();
  }
}

const pdfRateWindow = new Map<string, { count: number; resetAt: number }>();

function checkPdfRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = pdfRateWindow.get(ip);
  if (!entry || now > entry.resetAt) {
    pdfRateWindow.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 120) return false;
  entry.count += 1;
  return true;
}

function normalizeHostValue(rawHost: string | null | undefined): string[] {
  if (!rawHost) return [];
  return rawHost
    .split(",")
    .map((part) => part.trim().toLowerCase().replace(/:(80|443)$/, ""))
    .filter(Boolean);
}

function getAllowedAppHosts(req: NextRequest): string[] {
  const hostSet = new Set<string>([
    ...normalizeHostValue(req.headers.get("x-forwarded-host")),
    ...normalizeHostValue(req.headers.get("host")),
    ...normalizeHostValue(req.nextUrl?.host),
  ]);
  return Array.from(hostSet);
}

function isAuthorizedPdfRequest(req: NextRequest): boolean {
  const authHeader = (req.headers.get("authorization") || "").trim();
  if (authHeader.toLowerCase().startsWith("bearer ") && authHeader.length > 16) {
    return true;
  }
  if (req.cookies.get("lis_token")?.value) {
    return true;
  }
  // Allow same-origin public QR patient / doctor portal browser requests cleanly (including proxied hosts)
  const reqHosts = getAllowedAppHosts(req);
  const origin = req.headers.get("origin") || req.headers.get("referer") || "";
  if (origin && reqHosts.length > 0) {
    try {
      const originUrl = new URL(origin);
      const originHost = originUrl.host.toLowerCase().replace(/:(80|443)$/, "");
      const originHostname = originUrl.hostname.toLowerCase();
      if (reqHosts.some((h) => h === originHost || h.split(":")[0] === originHostname)) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

export async function POST(req: NextRequest) {
  try {
    if (!isAuthorizedPdfRequest(req)) {
      return NextResponse.json(
        { error: "Unauthorized PDF generation request" },
        { status: 401 }
      );
    }

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "local";
    if (!checkPdfRateLimit(clientIp)) {
      return NextResponse.json(
        { error: "Too many PDF generation requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { html, filename } = body;

    if (!html || typeof html !== "string") {
      return NextResponse.json(
        { error: "Missing required 'html' in request body" },
        { status: 400 }
      );
    }

    // Input payload size defense (max 10MB)
    if (html.length > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Report HTML payload exceeds maximum permitted size" },
        { status: 413 }
      );
    }

    ensureCacheDir();

    // Deterministic cryptographic SHA-256 hash representing exact report state
    const contentHash = crypto.createHash("sha256").update(html).digest("hex");
    const cachedFilePath = path.join(CACHE_DIR, `${contentHash}.pdf`);
    const safeFilename = (filename || "LabReport.pdf").replace(/[^a-zA-Z0-9_.-]/g, "_");

    // 1. Instant Disk Cache Hit (0% CPU, 0 MB RAM, < 10ms execution)
    if (fs.existsSync(cachedFilePath)) {
      try {
        const cachedBuffer = fs.readFileSync(cachedFilePath);
        if (cachedBuffer && cachedBuffer.length > 500) {
          return new NextResponse(new Uint8Array(cachedBuffer), {
            status: 200,
            headers: {
              "Content-Type": "application/pdf",
              "Content-Disposition": `attachment; filename="${safeFilename}"`,
              "Content-Length": String(cachedBuffer.length),
              "X-PDF-Cache": "HIT",
              "ETag": `"${contentHash}"`,
              "Cache-Control": "private, no-store",
            },
          });
        }
      } catch (readErr) {
        console.warn("Failed reading cached PDF from disk, regenerating:", readErr);
      }
    }

    const allowedAppHosts = getAllowedAppHosts(req);

    // 2. Request Deduplication (SingleFlight pattern): Multiple concurrent requests await single render
    let generationPromise = inflightGenerations.get(contentHash);
    if (!generationPromise) {
      generationPromise = (async () => {
        try {
          const buffer = await renderPdfWithChrome(html, allowedAppHosts);
          // Persist to disk cache atomically
          try {
            const tempFile = `${cachedFilePath}.tmp.${Date.now()}`;
            fs.writeFileSync(tempFile, buffer);
            fs.renameSync(tempFile, cachedFilePath);
          } catch (writeErr) {
            console.warn("Could not save PDF to disk cache:", writeErr);
          }
          return buffer;
        } finally {
          inflightGenerations.delete(contentHash);
        }
      })();
      inflightGenerations.set(contentHash, generationPromise);
    }

    const pdfBuffer = await generationPromise;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "Content-Length": String(pdfBuffer.length),
        "X-PDF-Cache": "MISS",
        "ETag": `"${contentHash}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err: any) {
    console.error("Puppeteer PDF generation error:", err);

    return NextResponse.json(
      {
        error: err.message || "Failed to generate PDF via Chrome engine",
      },
      { status: 500 }
    );
  }
}
