import { readIpaInfo } from './ipaMetadata.js';
import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import { config, DOWNLOAD_TIMEOUT_MS } from "../config.js";
import { LOCAL_UPLOAD_ACCOUNT_HASH } from "../constants.js";
import { inject } from "./sinfInjector.js";
import { prepareIpaForOTA } from './sapAuth.js';
import { downloadArtwork, validateArtworkURL } from "./artwork.js";
import { ChunkedDownloader } from "./chunkedDownloader.js";
import type {
  DownloadTask,
  IpaSigningInfo,
  Software,
  Sinf,
} from "../types/index.js";

const tasks = new Map<string, DownloadTask>();
const abortControllers = new Map<string, AbortController>();
const chunkDownloaders = new Map<string, ChunkedDownloader>();
const progressListeners = new Map<string, Set<(task: DownloadTask) => void>>();

const PACKAGES_DIR = path.join(config.dataDir, "packages");
const TASKS_FILE = path.join(config.dataDir, "tasks.json");
// Legacy file from old code — cleaned up on startup
const LEGACY_DOWNLOADS_FILE = path.join(config.dataDir, "downloads.json");

// --- Security: path segment validation ---
const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;

/** Validate and sanitize a path segment. Rejects traversal, replaces unsafe chars. */
function safePathSegment(value: string, label: string): string {
  if (!value || value === "." || value === "..") {
    throw new Error(`Invalid ${label}`);
  }
  if (SAFE_SEGMENT_RE.test(value)) return value;
  const cleaned = value.replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!cleaned || cleaned === "." || cleaned === "..") {
    throw new Error(`Invalid ${label}`);
  }
  return cleaned;
}

// --- Security: download URL allowlist ---
const ALLOWED_DOWNLOAD_HOSTS_RE = /\.apple\.com$/i;

export function validateDownloadURL(url: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid download URL");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Download URL must use HTTPS");
  }

  if (!ALLOWED_DOWNLOAD_HOSTS_RE.test(parsed.hostname)) {
    throw new Error("Download URL must be from an Apple domain (*.apple.com)");
  }

  if (
    /^\d+\.\d+\.\d+\.\d+$/.test(parsed.hostname) ||
    parsed.hostname.startsWith("[")
  ) {
    throw new Error("Download URL must not use IP addresses");
  }
}

// --- Security: sanitize task for API responses ---
export function sanitizeTaskForResponse(
  task: DownloadTask,
): Omit<
  DownloadTask,
  "downloadURL" | "artworkURL" | "sinfs" | "iTunesMetadata" | "filePath"
> & { hasFile?: boolean } {
  const {
    downloadURL,
    artworkURL,
    sinfs,
    iTunesMetadata,
    filePath,
    ...safe
  } = task;
  return {
    ...safe,
    hasFile: !!filePath && fs.existsSync(filePath),
  };
}

// --- Persistence: save only completed task metadata (no secrets) ---
function persistTasks() {
  const completed = Array.from(tasks.values())
    .filter((t) => t.status === "completed" && t.filePath)
    .map((t) => ({
      id: t.id,
      software: t.software,
      displayName: t.displayName,
      originalFileName: t.originalFileName,
      globallyVisible: t.globallyVisible === true,
      storefrontId: t.storefrontId,
      storefrontSource: t.storefrontSource,
      favorite: t.favorite === true,
      retentionStartedAt: t.retentionStartedAt,
      accountHash: t.accountHash,
      downloadURL: "",
      sinfs: [],
      status: t.status,
      progress: t.progress,
      speed: t.speed,
      filePath: t.filePath,
      signingInfo: t.signingInfo,
      createdAt: t.createdAt,
    }));
  fs.writeFileSync(TASKS_FILE, JSON.stringify(completed, null, 2));
}

// Auto-cleanup: delete completed files older than configured days
export function runTimeCleanup() {
  const { autoCleanupDays } = config;
  if (autoCleanupDays <= 0) return;
  const cutoff = Date.now() - autoCleanupDays * 24 * 60 * 60 * 1000;

  // Collect IDs first to avoid mutating the map during iteration
  const expiredIds: string[] = [];
  for (const task of tasks.values()) {
    if (
      task.status === "completed" &&
      !task.favorite &&
      task.filePath &&
      fs.existsSync(task.filePath)
    ) {
      try {
        const retainedSince = Date.parse(task.retentionStartedAt || task.createdAt);
        if (retainedSince < cutoff) {
          expiredIds.push(task.id);
        }
      } catch {
        // File inaccessible — skip
      }
    }
  }

  for (const id of expiredIds) {
    console.log(`[Cleanup] Deleting expired task: ${id}`);
    deleteTask(id);
  }
}

// Auto-cleanup: evict oldest completed files when total size exceeds limit
export function runSpaceCleanup() {
  const { autoCleanupMaxMB } = config;
  if (autoCleanupMaxMB <= 0) return;
  const maxBytes = autoCleanupMaxMB * 1024 * 1024;

  let totalBytes = 0;
  const fileTasks: { id: string; size: number; mtimeMs: number }[] = [];

  for (const task of tasks.values()) {
    if (
      task.status === "completed" &&
      task.filePath &&
      fs.existsSync(task.filePath)
    ) {
      try {
        const stat = fs.statSync(task.filePath);
        totalBytes += stat.size;
        if (!task.favorite) fileTasks.push({ id: task.id, size: stat.size, mtimeMs: stat.mtimeMs });
      } catch {
        // File inaccessible — skip
      }
    }
  }

  if (totalBytes <= maxBytes) return;

  fileTasks.sort((a, b) => a.mtimeMs - b.mtimeMs);
  for (const ft of fileTasks) {
    console.log(`[Cleanup] Space limit exceeded, deleting task: ${ft.id}`);
    deleteTask(ft.id);
    totalBytes -= ft.size;
    if (totalBytes <= maxBytes) break;
  }
}

// Schedule daily time-based cleanup at midnight (self-correcting to avoid drift)
function scheduleDailyCleanup() {
  function msUntilMidnight(): number {
    const now = new Date();
    const next = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      0,
    );
    return next.getTime() - now.getTime();
  }

  function tick() {
    runTimeCleanup();
    setTimeout(tick, msUntilMidnight());
  }

  setTimeout(tick, msUntilMidnight());
}

function initOnStartup() {
  // Remove legacy downloads.json from old code
  if (fs.existsSync(LEGACY_DOWNLOADS_FILE)) {
    fs.unlinkSync(LEGACY_DOWNLOADS_FILE);
  }

  // Ensure packages dir exists
  fs.mkdirSync(PACKAGES_DIR, { recursive: true });

  // Load completed tasks from previous run
  if (fs.existsSync(TASKS_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(TASKS_FILE, "utf-8"));
      if (Array.isArray(data)) {
        for (const item of data) {
          // Only restore completed tasks whose IPA file still exists
          if (
            item.id &&
            item.status === "completed" &&
            item.filePath &&
            fs.existsSync(item.filePath)
          ) {
            const task: DownloadTask = {
              id: item.id,
              software: item.software,
              displayName: item.displayName,
              originalFileName: item.originalFileName,
              globallyVisible: item.globallyVisible === true,
              storefrontId: item.storefrontId,
              storefrontSource: item.storefrontSource,
              favorite:
                item.favorite === undefined
                  ? item.accountHash === LOCAL_UPLOAD_ACCOUNT_HASH
                  : item.favorite === true,
              // Existing packages receive a one-time full retention period.
              retentionStartedAt: item.retentionStartedAt || new Date().toISOString(),
              accountHash: item.accountHash,
              downloadURL: "",
              sinfs: [],
              status: "completed",
              progress: 100,
              speed: "0 B/s",
              filePath: item.filePath,
              signingInfo: item.signingInfo,
              createdAt: item.createdAt,
            };
            tasks.set(task.id, task);
          }
        }
      }
    } catch {
      // Corrupted file — start fresh
    }
  }

  // Clean up orphaned IPA files (files without a task)
  cleanOrphanedPackages();

  if (tasks.size > 0) persistTasks();

  // Run time-based cleanup once on startup, then schedule daily
  runTimeCleanup();
  scheduleDailyCleanup();
}

function cleanOrphanedPackages() {
  const knownPaths = new Set<string>();
  for (const task of tasks.values()) {
    if (task.filePath) {
      knownPaths.add(path.resolve(task.filePath));
    }
  }

  const packagesBase = path.resolve(PACKAGES_DIR);

  function walkAndClean(dir: string) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkAndClean(fullPath);
        // Remove empty directories
        if (fs.readdirSync(fullPath).length === 0) {
          fs.rmdirSync(fullPath);
        }
      } else if (
        entry.isFile() &&
        !knownPaths.has(path.resolve(fullPath)) &&
        /\.ipa\.part\d+$/.test(entry.name)
      ) {
        // Remove leftover chunk temp files, but keep orphaned .ipa files.
        fs.unlinkSync(fullPath);
      }
    }
  }

  walkAndClean(packagesBase);
}

// Initialize on startup
initOnStartup();

function notifyProgress(task: DownloadTask) {
  const listeners = progressListeners.get(task.id);
  if (listeners) {
    for (const listener of listeners) {
      listener(task);
    }
  }
}

export function addProgressListener(
  taskId: string,
  listener: (task: DownloadTask) => void,
) {
  let listeners = progressListeners.get(taskId);
  if (!listeners) {
    listeners = new Set();
    progressListeners.set(taskId, listeners);
  }
  listeners.add(listener);
}

export function removeProgressListener(
  taskId: string,
  listener: (task: DownloadTask) => void,
) {
  const listeners = progressListeners.get(taskId);
  if (listeners) {
    listeners.delete(listener);
    if (listeners.size === 0) {
      progressListeners.delete(taskId);
    }
  }
}

export function getAllTasks(): DownloadTask[] {
  return Array.from(tasks.values());
}

export function getTask(id: string): DownloadTask | undefined {
  return tasks.get(id);
}

export function updateTaskSigningInfo(
  id: string,
  signingInfo: IpaSigningInfo,
): DownloadTask | undefined {
  const task = tasks.get(id);
  if (!task) return undefined;

  task.signingInfo = signingInfo;
  persistTasks();
  notifyProgress(task);
  return task;
}

export function updateTaskRegion(id: string, storefrontId: string, source: 'ipa-metadata' | 'account'): boolean {
  const task = tasks.get(id);
  if (!task || task.status !== 'completed' || task.storefrontId) return false;
  task.storefrontId = storefrontId;
  task.storefrontSource = source;
  persistTasks();
  return true;
}

export function updateTaskFavorite(id: string, favorite: boolean): DownloadTask | undefined {
  const task = tasks.get(id);
  if (!task) return undefined;
  if (task.favorite && !favorite) task.retentionStartedAt = new Date().toISOString();
  task.favorite = favorite;
  persistTasks();
  return task;
}

export function updateTaskVisibility(id: string, globallyVisible: boolean): DownloadTask | undefined {
  const task = tasks.get(id);
  if (!task) return undefined;
  task.globallyVisible = globallyVisible;
  persistTasks();
  return task;
}

export function updateTaskDisplayName(
  id: string,
  displayName?: string,
): DownloadTask | undefined {
  const task = tasks.get(id);
  if (!task) return undefined;

  task.displayName = displayName;
  persistTasks();
  notifyProgress(task);
  return task;
}

export function deleteTask(id: string): boolean {
  const task = tasks.get(id);
  if (!task) return false;

  // Abort if downloading
  const controller = abortControllers.get(id);
  if (controller) {
    controller.abort();
    abortControllers.delete(id);
  }
  const downloader = chunkDownloaders.get(id);
  if (downloader) {
    downloader.abort();
    chunkDownloaders.delete(id);
  }

  // Remove file if exists, with path safety check
  if (task.filePath) {
    const resolved = path.resolve(task.filePath);
    const packagesBase = path.resolve(PACKAGES_DIR);
    if (
      resolved.startsWith(packagesBase + path.sep) &&
      fs.existsSync(resolved)
    ) {
      fs.unlinkSync(resolved);

      // Clean up empty parent directories
      let dir = path.dirname(resolved);
      while (dir !== packagesBase && dir.startsWith(packagesBase)) {
        const contents = fs.readdirSync(dir);
        if (contents.length === 0) {
          fs.rmdirSync(dir);
          dir = path.dirname(dir);
        } else {
          break;
        }
      }
    }
  }

  tasks.delete(id);
  progressListeners.delete(id);
  persistTasks();
  return true;
}

export function pauseTask(id: string): boolean {
  const task = tasks.get(id);
  if (!task || task.status !== "downloading") return false;

  const controller = abortControllers.get(id);
  if (controller) {
    controller.abort();
    abortControllers.delete(id);
  }
  const downloader = chunkDownloaders.get(id);
  if (downloader) {
    downloader.abort();
    chunkDownloaders.delete(id);
  }

  task.status = "paused";
  notifyProgress(task);
  return true;
}

export function resumeTask(id: string): boolean {
  const task = tasks.get(id);
  if (!task || task.status !== "paused") return false;

  startDownload(task);
  return true;
}

export function createTask(
  software: Software,
  accountHash: string,
  downloadURL: string,
  sinfs: Sinf[],
  iTunesMetadata?: string,
  artworkURL?: string,
  storefrontId?: string,
): DownloadTask {
  // Validate download URL
  validateDownloadURL(downloadURL);
  if (artworkURL) validateArtworkURL(artworkURL);

  // Validate path segments
  safePathSegment(accountHash, "accountHash");
  safePathSegment(software.bundleID, "bundleID");
  safePathSegment(software.version, "version");

  const task: DownloadTask = {
    id: uuidv4(),
    software,
    accountHash,
    downloadURL,
    artworkURL,
    sinfs,
    iTunesMetadata,
    storefrontId,
    storefrontSource: storefrontId ? 'download' : undefined,
    status: "pending",
    progress: 0,
    speed: "0 B/s",
    createdAt: new Date().toISOString(),
  };

  tasks.set(task.id, task);
  startDownload(task);
  return task;
}

export function createUploadedTask(
  software: Software,
  accountHash: string,
  sourceFilePath: string,
  signingInfo?: IpaSigningInfo,
  originalFileName?: string,
  displayName?: string,
): DownloadTask {
  safePathSegment(accountHash, "accountHash");
  safePathSegment(software.bundleID, "bundleID");
  safePathSegment(software.version, "version");

  const task: DownloadTask = {
    id: uuidv4(),
    software,
    displayName,
    originalFileName,
    accountHash,
    downloadURL: "",
    sinfs: [],
    status: "completed",
    favorite: accountHash === LOCAL_UPLOAD_ACCOUNT_HASH,
    retentionStartedAt: new Date().toISOString(),
    progress: 100,
    speed: "0 B/s",
    signingInfo,
    createdAt: new Date().toISOString(),
  };

  const dir = path.join(
    PACKAGES_DIR,
    safePathSegment(accountHash, "accountHash"),
    safePathSegment(software.bundleID, "bundleID"),
    safePathSegment(software.version, "version"),
  );
  const resolvedDir = path.resolve(dir);
  const packagesBase = path.resolve(PACKAGES_DIR);
  if (!resolvedDir.startsWith(packagesBase + path.sep)) {
    throw new Error("Invalid path");
  }

  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `${task.id}.ipa`);
  const resolvedSource = path.resolve(sourceFilePath);
  if (!resolvedSource.startsWith(packagesBase + path.sep)) {
    throw new Error("Invalid source path");
  }

  fs.renameSync(sourceFilePath, filePath);
  task.filePath = filePath;
  tasks.set(task.id, task);
  persistTasks();
  notifyProgress(task);
  return task;
}

async function startDownload(task: DownloadTask) {
  // Pre-download cleanup: expire old files + enforce space limit
  runTimeCleanup();
  runSpaceCleanup();

  const controller = new AbortController();
  abortControllers.set(task.id, controller);

  // Set a global timeout for the entire download
  const timeout = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);

  task.status = "downloading";
  task.progress = 0;
  task.speed = "0 B/s";
  task.error = undefined;
  notifyProgress(task);

  // Sanitize path segments
  const safeAccountHash = safePathSegment(task.accountHash, "accountHash");
  const safeBundleID = safePathSegment(task.software.bundleID, "bundleID");
  const safeVersion = safePathSegment(task.software.version, "version");

  const dir = path.join(
    PACKAGES_DIR,
    safeAccountHash,
    safeBundleID,
    safeVersion,
  );

  // Verify the resolved path is within PACKAGES_DIR
  const resolvedDir = path.resolve(dir);
  const packagesBase = path.resolve(PACKAGES_DIR);
  if (!resolvedDir.startsWith(packagesBase + path.sep)) {
    task.status = "failed";
    task.error = "Invalid path";
    clearTimeout(timeout);
    notifyProgress(task);
    return;
  }

  fs.mkdirSync(dir, { recursive: true });

  const filePath = path.join(dir, `${task.id}.ipa`);
  task.filePath = filePath;

  try {
    // Re-validate download URL before fetching
    validateDownloadURL(task.downloadURL);

    const artworkPromise = downloadArtwork(task.artworkURL, controller.signal).catch(
      () => undefined,
    );

    const downloader = new ChunkedDownloader(task.downloadURL, filePath, {
      onProgress: (info) => {
        task.speed = info.speed;
        if (info.total > 0) {
          task.progress = Math.round((info.downloaded / info.total) * 100);
        }
        notifyProgress(task);
      },
    });
    chunkDownloaders.set(task.id, downloader);

    await downloader.download(controller.signal);

    chunkDownloaders.delete(task.id);

    // Verify the downloaded main app before injection or publication. Legacy
    // iOS plists may omit platform declarations, but conflicting ones fail.
    try {
      await readIpaInfo(filePath, task.software.name, task.software.bundleID);
    } catch (error) {
      await fs.promises.rm(filePath, { force: true });
      task.filePath = undefined;
      throw error;
    }
    const artwork = await artworkPromise;

    // Add any available license data, metadata, and artwork. Some Apple device
    // downloads omit SINF data; their package is still valid and must keep flowing.
    if (task.sinfs.length > 0 || task.iTunesMetadata || artwork) {
      task.status = "injecting";
      task.progress = 100;
      notifyProgress(task);

      await inject(task.sinfs, filePath, task.iTunesMetadata, artwork);
    }

    // Required even for SINF-free packages: OTA installers consume a forward
    // ZIP stream, unlike desktop tools which can first read the central directory.
    task.status = "injecting";
    notifyProgress(task);
    await prepareIpaForOTA(filePath);

    task.status = "completed";
    task.retentionStartedAt = new Date().toISOString();
    task.progress = 100;
    abortControllers.delete(task.id);
    clearTimeout(timeout);

    // Strip sensitive data after successful compile
    task.downloadURL = "";
    task.artworkURL = undefined;
    task.sinfs = [];
    task.iTunesMetadata = undefined;

    // Persist completed task metadata (no secrets)
    persistTasks();
    notifyProgress(task);
  } catch (err) {
    chunkDownloaders.delete(task.id);
    abortControllers.delete(task.id);
    clearTimeout(timeout);

    if (err instanceof Error && err.name === "AbortError") {
      // Status may have been changed to "paused" externally by pauseTask()
      if ((task.status as string) === "paused") return;
      task.status = "failed";
      task.error = "Download timed out";
      notifyProgress(task);
      return;
    }

    task.status = "failed";
    console.error(
      `Download ${task.id} failed:`,
      err instanceof Error ? err.message : err,
    );
    task.error = "Download failed";
    notifyProgress(task);
  }
}
