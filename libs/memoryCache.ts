export function shareInFlight<Value>() {
  const pending = new Map<string, Promise<Value>>();

  return (key: string, load: () => Promise<Value>): Promise<Value> => {
    const existing = pending.get(key);
    if (existing) return existing;

    const request = Promise.resolve()
      .then(load)
      .finally(() => {
        pending.delete(key);
      });
    pending.set(key, request);
    return request;
  };
}

export function createMemoryCache<Value>({
  maxEntries,
  getTtlMs,
}: {
  maxEntries: number;
  getTtlMs: (value: Value) => number;
}) {
  const entries = new Map<string, { value: Value; expiresAt: number }>();
  const loadOnce = shareInFlight<Value>();

  return (
    key: string,
    load: (previous: Value | undefined) => Promise<Value>,
  ): Promise<Value> => {
    const cached = entries.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached.value);
    }

    return loadOnce(key, async () => {
      const value = await load(cached?.value);
      entries.delete(key);
      entries.set(key, { value, expiresAt: Date.now() + getTtlMs(value) });
      if (entries.size > maxEntries) {
        const oldest = entries.keys().next().value;
        if (oldest !== undefined) entries.delete(oldest);
      }
      return value;
    });
  };
}
