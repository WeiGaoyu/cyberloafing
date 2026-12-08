// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
// Keep only failed storage retries; disposed editor views must not be revisited.
export class PendingSaves {
  #retry = new Map();

  flushActive(kind, view) {
    if (!view) return true;
    let ok = false;
    try { ok = view.flush?.() !== false; } catch { /* Keep a retry for exit. */ }
    if (ok) this.#retry.delete(kind);
    else this.#retry.set(kind, view.retryPending ?? (() => false));
    return ok;
  }

  flushAll(kind, view) {
    let ok = this.flushActive(kind, view);
    for (const [key, retry] of this.#retry) {
      if (key === kind && view) continue;
      try {
        if (retry() !== false) this.#retry.delete(key);
        else ok = false;
      } catch { ok = false; }
    }
    return ok;
  }
}
