import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import { config } from '../config.js';

export interface SAPAuthCookie {
  name: string;
  value: string;
  path: string;
  domain?: string;
  expiresAt?: number;
  httpOnly: boolean;
  secure: boolean;
}

export interface SAPAuthRequest {
  nativeState?: string;
  email: string;
  password: string;
  authCode?: string;
  deviceId: string;
  existingCookies?: SAPAuthCookie[];
}

export interface SAPAuthAccount {
  nativeState?: string;
  email: string;
  appleId: string;
  store: string;
  firstName: string;
  lastName: string;
  passwordToken: string;
  directoryServicesIdentifier: string;
  cookies: SAPAuthCookie[];
  deviceIdentifier: string;
  pod?: string;
}

export interface SAPAuthResult {
  nativeState?: string;
  account?: SAPAuthAccount;
  error?: string;
  codeRequired?: boolean;
  cookies?: SAPAuthCookie[];
}

export interface SAPKBSyncRequest {
  deviceId: string;
  dsid: string;
}

export interface SAPKBSyncResult {
  kbsync?: string;
  error?: string;
}

const MAX_HELPER_OUTPUT_BYTES = 1024 * 1024;

export function runSAPAuthentication(input: SAPAuthRequest, signal?: AbortSignal): Promise<SAPAuthResult> {
  return runSAPHelper(input, signal);
}

export function runSAPKBSync(input: SAPKBSyncRequest): Promise<SAPKBSyncResult> {
  return runSAPHelper({ operation: 'kbsync', deviceId: input.deviceId, dsid: input.dsid });
}

export async function prepareIpaForOTA(packagePath: string): Promise<void> {
  const result = await runStandaloneSAPHelper({ operation: 'prepare-ipa', packagePath });
  if (!result.prepared || result.error) throw new Error('IPA streaming preparation failed');
}

function runStandaloneSAPHelper(input: Record<string, unknown>): Promise<SAPHelperResponse> {
  return new Promise((resolve, reject) => {
    const child = spawn(config.sapAuthHelperPath, [], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        XDG_CACHE_HOME: process.env.XDG_CACHE_HOME || `${config.dataDir}/cache`,
      },
    });
    let stdout = '';
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      fn();
    };
    const timeout = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      finish(() => reject(new Error('SAP authentication helper timed out')));
    }, config.sapAuthTimeoutMs);

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
      if (Buffer.byteLength(stdout) > MAX_HELPER_OUTPUT_BYTES) {
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
        finish(() => reject(new Error('SAP authentication response is too large')));
      }
    });
    child.stderr.on('data', () => {});
    child.on('error', (err) => finish(() => reject(err)));
    child.on('close', (code) => {
      finish(() => {
        const line = stdout.trim();
        if (!line) {
          reject(new Error(code === 0 ? 'SAP authentication helper returned no response' : 'Apple helper failed; retry the request'));
          return;
        }
        try {
          resolve(JSON.parse(line) as SAPHelperResponse);
        } catch {
          reject(new Error('SAP authentication helper returned invalid JSON'));
        }
      });
    });
    try {
      child.stdin.end(`${JSON.stringify(input)}\n`);
    } catch (err) {
      finish(() => reject(err instanceof Error ? err : new Error(String(err))));
    }
  });
}

type SAPHelperResponse = SAPAuthResult &
  SAPKBSyncResult & { prepared?: boolean; [key: string]: unknown };

const MAX_WORKERS = 1;
const MAX_WAITING = 32;
const WORKER_IDLE_TTL_MS = 10 * 60 * 1000;

interface PendingWorkerRequest {
  id: string;
  resolve: (res: SAPHelperResponse) => void;
  reject: (err: Error) => void;
  cleanup: () => void;
}

class SAPWorker {
  readonly child: ChildProcessWithoutNullStreams;
  private buffer = '';
  private current: PendingWorkerRequest | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;

  constructor(private readonly onClosed: (worker: SAPWorker) => void) {
    this.child = spawn(config.sapAuthHelperPath, ['--worker'], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        XDG_CACHE_HOME: process.env.XDG_CACHE_HOME || `${config.dataDir}/cache`,
      },
    });
    this.child.stdout.setEncoding('utf8');
    this.child.stderr.setEncoding('utf8');

    this.child.stdout.on('data', (chunk: string) => {
      this.buffer += chunk;
      if (Buffer.byteLength(this.buffer) > MAX_HELPER_OUTPUT_BYTES) {
        const pending = this.current;
        this.current = null;
        this.destroy();
        if (pending) {
          pending.cleanup();
          pending.reject(new Error('SAP authentication response is too large'));
        }
        return;
      }
      let newlineIndex: number;
      while ((newlineIndex = this.buffer.indexOf('\n')) !== -1) {
        const line = this.buffer.slice(0, newlineIndex).trim();
        this.buffer = this.buffer.slice(newlineIndex + 1);
        if (!line) continue;
        const pending = this.current;
        if (!pending) continue;
        this.current = null;
        pending.cleanup();
        try {
          const parsed = JSON.parse(line) as SAPHelperResponse;
          if (parsed.id !== undefined && String(parsed.id) !== pending.id) {
            this.destroy();
            pending.reject(new Error('SAP authentication helper returned out-of-order response'));
            return;
          }
          pending.resolve(parsed);
        } catch {
          this.destroy();
          pending.reject(new Error('SAP authentication helper returned invalid JSON'));
        }
      }
    });

    this.child.stderr.on('data', () => {
      // Drain stderr to prevent pipe backpressure without retaining sensitive diagnostics.
    });

    this.child.on('error', (error) => {
      const pending = this.current;
      this.current = null;
      this.destroy();
      if (pending) {
        pending.cleanup();
        pending.reject(error);
      }
    });

    this.child.on('close', (code) => {
      const pending = this.current;
      this.current = null;
      this.markClosed();
      if (pending) {
        pending.cleanup();
        pending.reject(
          new Error(
            code === 0 ? 'SAP authentication helper returned no response' : 'Apple helper failed; retry the request',
          ),
        );
      }
    });
  }

  get isClosed() {
    return this.closed;
  }

  touchIdle(onIdleExpire: () => void) {
    this.clearIdle();
    this.idleTimer = setTimeout(() => {
      if (!this.current && !this.closed) {
        onIdleExpire();
        this.destroy();
      }
    }, WORKER_IDLE_TTL_MS);
    this.idleTimer.unref?.();
  }

  clearIdle() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private markClosed() {
    if (this.closed) return;
    this.closed = true;
    this.clearIdle();
    this.onClosed(this);
  }

  destroy() {
    if (this.closed) return;
    this.markClosed();
    try {
      this.child.kill('SIGKILL');
    } catch {
      // ignore already exited child
    }
  }

  send(input: Record<string, unknown>, id: string, signal?: AbortSignal): Promise<SAPHelperResponse> {
    if (this.closed || this.current) {
      return Promise.reject(new Error('SAP worker unavailable'));
    }
    this.clearIdle();

    return new Promise((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        signal?.removeEventListener('abort', onAbort);
      };

      const onAbort = () => {
        if (this.current?.id === id) this.current = null;
        cleanup();
        this.destroy();
        reject(new Error('Apple request cancelled'));
      };

      const timeout = setTimeout(() => {
        if (this.current?.id === id) this.current = null;
        cleanup();
        this.destroy();
        reject(new Error('SAP authentication helper timed out'));
      }, config.sapAuthTimeoutMs);

      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener('abort', onAbort, { once: true });

      this.current = { id, resolve, reject, cleanup };
      try {
        this.child.stdin.write(`${JSON.stringify({ ...input, id })}\n`);
      } catch (err) {
        if (this.current?.id === id) this.current = null;
        cleanup();
        this.destroy();
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }
}

const allWorkers = new Set<SAPWorker>();
const idleWorkers: SAPWorker[] = [];
const waitingHelpers: Array<() => void> = [];
let activeHelpers = 0;
let nextRequestId = 0;

process.once('exit', () => {
  for (const worker of allWorkers) worker.destroy();
});

export function prewarmSAPWorker(): void {
  if (process.env.VITEST || allWorkers.size > 0 || activeHelpers > 0) return;
  void runSAPHelper({ operation: 'warmup-vm' }).catch(() => {
    // Helper binary may be absent in non-Docker local dev; fail silently.
  });
}

function acquireWorker(): SAPWorker {
  while (idleWorkers.length > 0) {
    const worker = idleWorkers.pop()!;
    if (!worker.isClosed) {
      worker.clearIdle();
      return worker;
    }
  }
  const worker = new SAPWorker((closedWorker) => {
    allWorkers.delete(closedWorker);
    const idx = idleWorkers.indexOf(closedWorker);
    if (idx !== -1) idleWorkers.splice(idx, 1);
  });
  allWorkers.add(worker);
  return worker;
}

export async function runSAPHelper(
  input:
    | SAPAuthRequest
    | (SAPKBSyncRequest & { operation: 'kbsync' })
    | { operation: 'prepare-ipa'; packagePath: string }
    | Record<string, unknown>,
  signal?: AbortSignal,
): Promise<SAPHelperResponse> {
  if (signal?.aborted) throw new Error('Apple request cancelled');
  if (waitingHelpers.length >= MAX_WAITING) throw new Error('Apple helper is busy; try again shortly');
  await new Promise<void>((resolve, reject) => {
    if (activeHelpers < MAX_WORKERS) {
      activeHelpers++;
      resolve();
      return;
    }
    const onWake = () => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    };
    const onAbort = () => {
      const idx = waitingHelpers.indexOf(onWake);
      if (idx !== -1) waitingHelpers.splice(idx, 1);
      reject(new Error('Apple request cancelled'));
    };
    waitingHelpers.push(onWake);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
  const operation = typeof (input as Record<string, unknown>).operation === 'string'
    ? String((input as Record<string, unknown>).operation)
    : '';
  let shouldRefillSlot = false;
  try {
    if (signal?.aborted) throw new Error('Apple request cancelled');
    const worker = acquireWorker();
    const id = String(++nextRequestId);
    try {
      const result = await worker.send(input as Record<string, unknown>, id, signal);
      if (!worker.isClosed) {
        if (idleWorkers.length >= 1) {
          worker.touchIdle(() => {
            const idx = idleWorkers.indexOf(worker);
            if (idx !== -1) idleWorkers.splice(idx, 1);
          });
        }
        idleWorkers.push(worker);
        if (!process.env.VITEST && operation !== 'warmup' && operation !== 'warmup-vm' && operation !== 'prepare-ipa') {
          shouldRefillSlot = true;
        }
      }
      return result;
    } catch (err) {
      worker.destroy();
      throw err;
    }
  } finally {
    const next = waitingHelpers.shift();
    if (next) {
      next();
    } else {
      activeHelpers--;
      if (shouldRefillSlot) {
        setImmediate(() => {
          if (activeHelpers !== 0 || waitingHelpers.length !== 0) return;
          if (!idleWorkers.some((worker) => !worker.isClosed)) return;
          void runSAPHelper({ operation: 'warmup-vm' }).catch(() => {
            // Next foreground request falls back to cold Open cleanly.
          });
        });
      }
    }
  }
}
