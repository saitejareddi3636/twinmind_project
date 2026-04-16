import crypto from 'crypto';

type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

const namespaces = new Map<string, Map<string, CacheEntry<unknown>>>();
const MAX_NAMESPACE_ENTRIES = 200;

function getNamespace(name: string): Map<string, CacheEntry<unknown>> {
  const existing = namespaces.get(name);
  if (existing) {
    return existing;
  }

  const created = new Map<string, CacheEntry<unknown>>();
  namespaces.set(name, created);
  return created;
}

function evictExpired(namespace: Map<string, CacheEntry<unknown>>, now: number): void {
  for (const [key, entry] of namespace.entries()) {
    if (entry.expiresAt <= now) {
      namespace.delete(key);
    }
  }
}

function evictOverflow(namespace: Map<string, CacheEntry<unknown>>): void {
  while (namespace.size > MAX_NAMESPACE_ENTRIES) {
    const firstKey = namespace.keys().next().value;
    if (!firstKey) {
      break;
    }
    namespace.delete(firstKey);
  }
}

export function buildCacheKey(parts: unknown[]): string {
  const payload = JSON.stringify(parts);
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export function getFromCache<T>(namespaceName: string, key: string): T | null {
  const now = Date.now();
  const namespace = getNamespace(namespaceName);

  evictExpired(namespace, now);

  const entry = namespace.get(key);
  if (!entry) {
    return null;
  }

  return entry.value as T;
}

export function setInCache<T>(
  namespaceName: string,
  key: string,
  value: T,
  ttlMs: number
): void {
  const now = Date.now();
  const namespace = getNamespace(namespaceName);

  evictExpired(namespace, now);

  namespace.set(key, {
    value,
    expiresAt: now + Math.max(1, ttlMs),
  });

  evictOverflow(namespace);
}