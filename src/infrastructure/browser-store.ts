import type { KeyValueStore } from '#application/ports.ts';

/** Browser storage. When it is blocked or full, values last until the page is closed. */
export class BrowserStore implements KeyValueStore {
  readonly #memory = new Map<string, string>();
  readonly #open: () => Storage;

  /** `open` may throw, because some browsers block storage altogether. */
  constructor(open: () => Storage) {
    this.#open = open;
  }

  read(key: string): string | null {
    const remembered = this.#memory.get(key);
    if (remembered !== undefined) return remembered;
    try {
      return this.#open().getItem(key);
    } catch {
      return null;
    }
  }

  write(key: string, value: string): void {
    this.#memory.set(key, value);
    try {
      this.#open().setItem(key, value);
    } catch {
      // The value is still in memory.
    }
  }
}
