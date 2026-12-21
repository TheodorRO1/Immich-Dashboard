/**
 * Tiny promise cache with in-flight de-duplication.
 * Prevents a burst of browser requests from spawning duplicate system calls.
 */
export function createCache(defaultTtl = 4000) {
  const entries = new Map();

  return {
    async get(key, producer, ttl = defaultTtl) {
      const now = Date.now();
      const hit = entries.get(key);
      if (hit) {
        if (hit.promise && now - hit.started < ttl) return hit.promise;
        if (!hit.promise && now - hit.started < ttl) return hit.value;
      }

      const promise = Promise.resolve()
        .then(producer)
        .then((value) => {
          entries.set(key, { value, started: Date.now() });
          return value;
        })
        .catch((error) => {
          entries.delete(key);
          throw error;
        });

      entries.set(key, { promise, started: now });
      return promise;
    },
    clear() {
      entries.clear();
    },
  };
}
