/**
 * Cache em memória (Blob URLs) para reprodução 100% fluida sem travamentos de rede
 * em 1×, 1,5× e 2×, com pré-carregamento sequencial das próximas etapas do funil.
 */

const blobUrlCache = new Map<string, string>();
const inFlightCache = new Map<string, Promise<string | null>>();
const listeners = new Map<string, Set<(blobUrl: string) => void>>();

let activePriorityPromises: Promise<unknown>[] = [];

function notifyListeners(url: string, blobUrl: string) {
  const subs = listeners.get(url);
  if (!subs) return;
  for (const cb of subs) {
    try {
      cb(blobUrl);
    } catch {
      // ignore listener errors
    }
  }
  listeners.delete(url);
}

export function getCachedVideoUrl(url: string): string | null {
  return blobUrlCache.get(url) ?? null;
}

export function onVideoCached(
  url: string,
  cb: (blobUrl: string) => void
): () => void {
  const existing = blobUrlCache.get(url);
  if (existing) {
    cb(existing);
    return () => {};
  }
  let subs = listeners.get(url);
  if (!subs) {
    subs = new Set();
    listeners.set(url, subs);
  }
  subs.add(cb);
  return () => {
    subs?.delete(cb);
  };
}

export function preloadVideoImmediate(url: string): Promise<string | null> {
  if (!url || typeof window === "undefined" || url.includes(".m3u8")) {
    return Promise.resolve(null);
  }

  const cached = blobUrlCache.get(url);
  if (cached) return Promise.resolve(cached);

  const existing = inFlightCache.get(url);
  if (existing) return existing;

  const task = fetch(url, { cache: "force-cache" })
    .then((res) => {
      if (!res.ok) return null;
      return res.blob();
    })
    .then((blob) => {
      if (!blob || blob.size < 1024) return null;
      const objectUrl = URL.createObjectURL(blob);
      blobUrlCache.set(url, objectUrl);
      notifyListeners(url, objectUrl);
      return objectUrl;
    })
    .catch(() => null)
    .finally(() => {
      inFlightCache.delete(url);
      activePriorityPromises = activePriorityPromises.filter((p) => p !== task);
    });

  inFlightCache.set(url, task);
  activePriorityPromises.push(task);
  return task;
}

export function queueNextVideoPreload(url: string): void {
  if (!url || typeof window === "undefined") return;
  if (blobUrlCache.has(url) || inFlightCache.has(url)) return;

  const waitList = [...activePriorityPromises];
  if (waitList.length === 0) {
    void preloadVideoImmediate(url);
    return;
  }

  Promise.allSettled(waitList).then(() => {
    if (!blobUrlCache.has(url) && !inFlightCache.has(url)) {
      void preloadVideoImmediate(url);
    }
  });
}
