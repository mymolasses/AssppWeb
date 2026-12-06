import { createRequire } from 'node:module';
import { createHash } from "crypto";
import { timingSafeEqual } from "crypto";

export interface QuickLink {
  name: string;
  url: string;
  group?: string;
  desc?: string;
  icon?: string;
}

export function parseQuickLinks(raw?: string): QuickLink[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const links: QuickLink[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      const rawUrl = typeof item.url === 'string' ? item.url.trim() : '';
      if (!name || !rawUrl) continue;
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(rawUrl);
      } catch {
        continue;
      }
      if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') continue;
      const entry: QuickLink = { name, url: parsedUrl.href };
      if (typeof item.group === 'string' && item.group.trim()) entry.group = item.group.trim();
      if (typeof item.desc === 'string' && item.desc.trim()) entry.desc = item.desc.trim();
      if (typeof item.icon === 'string' && item.icon.trim()) entry.icon = item.icon.trim();
      links.push(entry);
      if (links.length >= 24) break;
    }
    return links;
  } catch {
    return [];
  }
}

export const config = {
  appVersion: createRequire(import.meta.url)('../package.json').version as string,
  port: parseInt(process.env.PORT || "8080"),
  dataDir: process.env.DATA_DIR || "./data",
  publicBaseUrl: process.env.PUBLIC_BASE_URL || "",
  disableHttpsRedirect:
    process.env.UNSAFE_DANGEROUSLY_DISABLE_HTTPS_REDIRECT === "true",
  // Auto-cleanup: 0 disables
  autoCleanupDays: (() => {
    const days = Number(process.env.AUTO_CLEANUP_DAYS ?? 14);
    return Number.isFinite(days) && days >= 0 ? days : 14;
  })(),
  autoCleanupMaxMB: parseInt(process.env.AUTO_CLEANUP_MAX_MB || "0", 10) || 0,
  // Max download file size in MB (0 disables)
  maxDownloadMB: parseInt(process.env.MAX_DOWNLOAD_MB || "0", 10) || 0,
  // Build info (injected via Docker build args)
  buildCommit: process.env.BUILD_COMMIT || "unknown",
  buildDate: process.env.BUILD_DATE || "unknown",
  // Access password protection (empty = disabled)
  accessPassword: process.env.ACCESS_PASSWORD || "",
  localIpaPassword: process.env.LOCAL_IPA_PASSWORD || "1234",
  sapAuthHelperPath:
    process.env.SAP_AUTH_HELPER_PATH || "/usr/local/bin/asspp-sap-auth",
  sapAuthTimeoutMs:
    parseInt(process.env.SAP_AUTH_TIMEOUT_MS || "300000", 10) || 300000,
  quickLinks: parseQuickLinks(process.env.QUICK_LINKS),
};

export const accessPasswordHash = config.accessPassword
  ? createHash("sha256").update(config.accessPassword).digest("hex")
  : "";
export const localIpaPasswordHash = createHash("sha256")
  .update(config.localIpaPassword)
  .digest("hex");

/** Timing-safe comparison of a client-supplied token against the precomputed hash. */
export function verifyAccessToken(token: string): boolean {
  const expected = Buffer.from(accessPasswordHash, "utf8");
  const actual = Buffer.from(token, "utf8");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function verifyLocalIpaPassword(password: string): boolean {
  const actual = createHash("sha256").update(password).digest("hex");
  return verifyLocalIpaToken(actual);
}

export function verifyLocalIpaToken(token: string): boolean {
  const expected = Buffer.from(localIpaPasswordHash, "utf8");
  const actual = Buffer.from(token, "utf8");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export const MAX_DOWNLOAD_SIZE = 8 * 1024 * 1024 * 1024; // 8 GB
export const DOWNLOAD_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8 hours
export const BAG_TIMEOUT_MS = 15_000; // 15 seconds
export const BAG_MAX_BYTES = 1024 * 1024; // 1 MB
export const MIN_ACCOUNT_HASH_LENGTH = 8;

// Chunked download settings
export const DOWNLOAD_THREADS = Math.max(
  1,
  Math.min(32, parseInt(process.env.DOWNLOAD_THREADS || "8", 10) || 8),
);
export const CHUNK_RETRY_COUNT = 3;
export const CHUNK_RETRY_DELAY_MS = 2000;
