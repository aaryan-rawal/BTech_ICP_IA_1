const DEFAULT_LOCK_TTL_MS = 10 * 60 * 1000;

const activeLocks = new Map();

function makeKey(namespace, ownerKey) {
  return `${namespace}:${String(ownerKey)}`;
}

export function acquireLock(namespace, ownerKey, meta = {}, ttlMs = DEFAULT_LOCK_TTL_MS) {
  const fullKey = makeKey(namespace, ownerKey);
  const existing = activeLocks.get(fullKey);
  const now = Date.now();

  if (existing && existing.expiresAt > now) {
    return false;
  }

  activeLocks.set(fullKey, {
    meta,
    acquiredAt: now,
    expiresAt: now + ttlMs,
  });
  return true;
}

export function releaseLock(namespace, ownerKey) {
  activeLocks.delete(makeKey(namespace, ownerKey));
}

export function getLock(namespace, ownerKey) {
  const fullKey = makeKey(namespace, ownerKey);
  const existing = activeLocks.get(fullKey);
  if (!existing) return null;
  if (existing.expiresAt <= Date.now()) {
    activeLocks.delete(fullKey);
    return null;
  }
  return existing;
}
