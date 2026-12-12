export const USER_STORAGE_CHANGED_EVENT = "roadwise:user-storage-changed";

const syncAccountKey = "roadwise-sync-account";
const syncChangesKey = "roadwise-sync-changes";
const syncPendingKey = "roadwise-sync-pending";

export function isUserStorageKey(key) {
  return /^(?:roadwise-|roadwise_)/.test(key) && !key.startsWith("roadwise-sync-");
}

export function getUserStorageSnapshot() {
  const snapshot = {};
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key && isUserStorageKey(key)) snapshot[key] = localStorage.getItem(key);
  }
  return snapshot;
}

export function applyUserStorageSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    throw new Error("Сервер повернув некоректні дані користувача.");
  }
  const keys = Object.keys(snapshot);
  if (keys.some((key) => !isUserStorageKey(key) || typeof snapshot[key] !== "string")) {
    throw new Error("Сервер повернув некоректне значення сховища користувача.");
  }

  const nextKeys = new Set(keys);
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (key && isUserStorageKey(key) && !nextKeys.has(key)) localStorage.removeItem(key);
  }
  for (const [key, value] of Object.entries(snapshot)) localStorage.setItem(key, value);
}

export function setUserStorageItem(key, value) {
  if (localStorage.getItem(key) === value) return;
  localStorage.setItem(key, value);
  notifyUserStorageChange({ key, value, deleted: false });
}

export function removeUserStorageItem(key) {
  if (localStorage.getItem(key) === null) return;
  localStorage.removeItem(key);
  notifyUserStorageChange({ key, deleted: true });
}

export function setSyncAccount(accountId) {
  localStorage.setItem(syncAccountKey, accountId);
}

export function getSyncAccount() {
  return localStorage.getItem(syncAccountKey);
}

export function hasPendingSync() {
  return localStorage.getItem(syncPendingKey) === "1" || getPendingSyncChanges().length > 0;
}

export function getPendingSyncChanges() {
  const stored = localStorage.getItem(syncChangesKey);
  if (!stored) return [];
  const changes = JSON.parse(stored);
  if (!Array.isArray(changes) || changes.some((change) =>
    !change || typeof change.key !== "string" || !isUserStorageKey(change.key) ||
    typeof change.deleted !== "boolean" ||
    (!change.deleted && typeof change.value !== "string")
  )) {
    throw new Error("Локальна черга синхронізації пошкоджена.");
  }
  return changes;
}

export function acknowledgeSyncChanges(changes) {
  const pending = new Map(getPendingSyncChanges().map((change) => [change.key, change]));
  for (const change of changes) {
    const current = pending.get(change.key);
    if (current && current.deleted === change.deleted && current.value === change.value) pending.delete(change.key);
  }
  if (pending.size) localStorage.setItem(syncChangesKey, JSON.stringify([...pending.values()]));
  else localStorage.removeItem(syncChangesKey);
}

export function clearPendingSyncChanges() {
  localStorage.removeItem(syncChangesKey);
}

export function markSyncPending() {
  localStorage.setItem(syncPendingKey, "1");
}

export function clearSyncPending() {
  if (getPendingSyncChanges().length) markSyncPending();
  else localStorage.removeItem(syncPendingKey);
}

function notifyUserStorageChange(change) {
  if (!isUserStorageKey(change.key)) return;
  if (typeof window === "undefined") return;
  if (getSyncAccount()) {
    const pending = new Map(getPendingSyncChanges().map((item) => [item.key, item]));
    pending.set(change.key, {
      key: change.key,
      value: change.deleted ? null : change.value,
      deleted: change.deleted
    });
    localStorage.setItem(syncChangesKey, JSON.stringify([...pending.values()]));
  }
  markSyncPending();
  window.dispatchEvent(new CustomEvent(USER_STORAGE_CHANGED_EVENT, { detail: change }));
}
