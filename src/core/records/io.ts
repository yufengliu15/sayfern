// JSON file persistence: lazy load, in-memory cache, serialized atomic writes.
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export interface JsonCodec<T> {
  /** Parsed JSON → in-memory value. */
  decode(raw: unknown): T;
  /** In-memory value → JSON-serializable value. */
  encode(data: T): unknown;
}

let tmpCounter = 0;

/** Write JSON to a temp file next to `path`, then rename over it. */
export async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.${++tmpCounter}.tmp`;
  await writeFile(tmp, JSON.stringify(value, null, 2) + "\n", "utf8");
  await rename(tmp, path);
}

function isNotFound(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "ENOENT";
}

/**
 * One JSON file with an in-memory copy. Reads load lazily once. Every mutation
 * runs on a per-file promise queue (load → mutate → write), so concurrent
 * read-modify-write calls never lose updates.
 */
export class JsonFile<T> {
  private data: T | undefined;
  private loading: Promise<T> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private removed = false;
  /** A touch() changed the cached value and the file does not hold it yet. */
  private dirty = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    readonly path: string,
    private readonly init: () => T,
    private readonly codec?: JsonCodec<T>,
  ) {}

  /** The cached value (loaded on first call). Callers must not mutate it outside update(). */
  get(): Promise<T> {
    if (this.data !== undefined) return Promise.resolve(this.data);
    if (!this.loading) {
      this.loading = this.load().then(
        (d) => {
          this.data = d;
          return d;
        },
        (err) => {
          this.loading = null;
          throw err;
        },
      );
    }
    return this.loading;
  }

  /** The cached value when the file is loaded, without loading it. Callers must not mutate it. */
  peek(): T | undefined {
    return this.data;
  }

  /** Serialized mutation. `fn` mutates the cached value in place; the file is rewritten after. */
  update<R>(fn: (data: T) => R): Promise<R> {
    const run = async (): Promise<R> => {
      if (this.removed) throw new Error(`File was removed: ${this.path}`);
      const data = await this.get();
      const result = fn(data);
      this.dirty = false;
      clearTimeout(this.timer);
      this.timer = undefined;
      await writeJsonAtomic(this.path, this.codec ? this.codec.encode(data) : data);
      return result;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }

  /**
   * Serialized mutation for small, frequent changes (practice time): the cached value changes now,
   * the file is rewritten with the next update(), or after `delayMs` at the latest, or by flush().
   */
  touch<R>(fn: (data: T) => R, delayMs = 60_000): Promise<R> {
    const run = async (): Promise<R> => {
      if (this.removed) throw new Error(`File was removed: ${this.path}`);
      const result = fn(await this.get());
      this.dirty = true;
      if (!this.timer) {
        this.timer = setTimeout(() => {
          this.timer = undefined;
          void this.flush().catch(() => undefined);
        }, delayMs);
        (this.timer as { unref?: () => void }).unref?.();
      }
      return result;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }

  /** Writes a pending touch() now. Resolves when every queued write is on disk. */
  async flush(): Promise<void> {
    // A touch() still in the queue marks the file dirty only when it runs.
    await this.queue;
    if (this.dirty && !this.removed) await this.update(() => undefined);
  }

  /** Deletes the file after pending writes finish; later updates fail. */
  remove(): Promise<void> {
    const run = async (): Promise<void> => {
      this.removed = true;
      this.dirty = false;
      clearTimeout(this.timer);
      await rm(this.path, { force: true });
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }

  private async load(): Promise<T> {
    let text: string;
    try {
      text = await readFile(this.path, "utf8");
    } catch (err) {
      if (isNotFound(err)) return this.init();
      throw err;
    }
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      // Keep the unreadable file for manual recovery instead of overwriting it.
      await rename(this.path, `${this.path}.corrupt-${Date.now()}`).catch(() => undefined);
      return this.init();
    }
    return this.codec ? this.codec.decode(raw) : (raw as T);
  }
}
